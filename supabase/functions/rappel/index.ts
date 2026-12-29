/* ═══ Rappel de 21h ═══
   Fonction Supabase « rappel ». « Verify JWT » doit être DÉSACTIVÉ : la
   fonction vérifie elle-même qui l'appelle (toi, connecté, ou la tâche planifiée).

   Actions : cle (clé publique), activer, couper, essai, envoi (tâche de 21h). */

import { createClient } from 'npm:@supabase/supabase-js@2.49.4';

const APP = 'https://habits-virid.vercel.app';
const HEURE = 21;

/* À garder en accord avec HABITS dans index.html.
   « dormir » n'y est pas : coché le jour J, il parle de la nuit qui suit,
   donc à 21h il est forcément vide. Airdrop s'arrête fin 2026,
   les étirements commencent en 2027. */
const A_COCHER = ['reveil', 'nofastfood', 'sport', 'travail', 'lecture', 'tracking', 'eau', 'skincare'];
const aCocher = (annee: string) => annee <= '2026' ? [...A_COCHER, 'airdrop'] : [...A_COCHER, 'etirements'];

const cleSecrete = () => {
  const cles = Deno.env.get('SUPABASE_SECRET_KEYS');
  const d = cles ? JSON.parse(cles).default : null;
  return d ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
};
const sb = createClient(Deno.env.get('SUPABASE_URL')!, cleSecrete(), { auth: { persistSession: false } });

const CORS = {
  'Access-Control-Allow-Origin': APP,
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const rep = (corps: unknown, status = 200) =>
  new Response(JSON.stringify(corps), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/* ─── Outils ─── */
type Octets = Uint8Array<ArrayBuffer>;
const utf8 = (s: string) => new TextEncoder().encode(s) as Octets;
const b64u = (o: Uint8Array) => btoa(String.fromCharCode(...o)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)) as Octets;
const coller = (...p: Uint8Array[]) => {
  const r = new Uint8Array(p.reduce((n, x) => n + x.length, 0));
  let i = 0;
  for (const x of p) { r.set(x, i); i += x.length; }
  return r as Octets;
};

/* ─── Clés de signature (VAPID) : créées une seule fois, puis relues ─── */
type Config = { jeton: string; cle_publique: string | null; cle_privee: JsonWebKey | null };
async function lireConfig(): Promise<Config> {
  const { data, error } = await sb.from('rappel_config').select('jeton, cle_publique, cle_privee').eq('id', 1).single();
  if (error) throw error;
  return data;
}
async function config(): Promise<{ jeton: string; cle_publique: string; cle_privee: JsonWebKey }> {
  let c = await lireConfig();
  if (!c.cle_publique || !c.cle_privee) {
    const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
    const pub = b64u(new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey)));
    const priv = await crypto.subtle.exportKey('jwk', k.privateKey);
    // Deux premiers appels simultanés : un seul écrit, l'autre relit.
    const { error } = await sb.from('rappel_config').update({ cle_publique: pub, cle_privee: priv }).eq('id', 1).is('cle_publique', null);
    if (error) throw error;
    c = await lireConfig();
  }
  return c as { jeton: string; cle_publique: string; cle_privee: JsonWebKey };
}

/* ─── Envoi chiffré (RFC 8291 et 8292) ─── */
type Abonne = { endpoint: string; user_id: string; p256dh: string; auth: string };

async function hkdf(sel: Octets, ikm: Octets, info: Octets, n: number) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sel, info }, k, n * 8)) as Octets;
}

async function chiffrer(a: Abonne, texte: string) {
  const ua = deB64u(a.p256dh);
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const as = new Uint8Array(await crypto.subtle.exportKey('raw', eph.publicKey)) as Octets;
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const commun = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, eph.privateKey, 256)) as Octets;
  const ikm = await hkdf(deB64u(a.auth), commun, coller(utf8('WebPush: info\0'), ua, as), 32);
  const sel = crypto.getRandomValues(new Uint8Array(16)) as Octets;
  const cek = await hkdf(sel, ikm, utf8('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(sel, ikm, utf8('Content-Encoding: nonce\0'), 12);
  const k = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const corps = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, k, coller(utf8(texte), new Uint8Array([2]))));
  return coller(sel, new Uint8Array([0, 0, 16, 0, as.length]), as, corps);
}

async function signature(endpoint: string, c: { cle_publique: string; cle_privee: JsonWebKey }) {
  const j = (o: unknown) => b64u(utf8(JSON.stringify(o)));
  const base = j({ typ: 'JWT', alg: 'ES256' }) + '.' +
    j({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: APP });
  const k = await crypto.subtle.importKey('jwk', c.cle_privee, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const s = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, k, utf8(base)));
  return `vapid t=${base}.${b64u(s)}, k=${c.cle_publique}`;
}

/* Renvoie true si le service de notifications a accepté le message. */
async function envoyer(a: Abonne, titre: string, texte: string, jour: string) {
  const c = await config();
  // Format « déclaratif » d'Apple : l'iPhone affiche et ouvre le lien tout seul.
  // Les autres navigateurs passent par le service worker, qui lit le même contenu.
  const message = JSON.stringify({
    web_push: 8030,
    notification: { title: titre, body: texte, lang: 'fr', navigate: `${APP}/?rappel=${jour}`, tag: 'rappel-21h' },
  });
  for (let essai = 0; essai < 3; essai++) {
    if (essai) await new Promise((r) => setTimeout(r, 2000 * essai));
    try {
      const r = await fetch(a.endpoint, {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(7000),
        headers: {
          Authorization: await signature(a.endpoint, c),
          'Content-Encoding': 'aes128gcm',
          'Content-Type': 'application/octet-stream',
          TTL: '10800', // téléphone éteint : réessayé jusqu'à minuit, pas après
          Urgency: 'high',
        },
        body: await chiffrer(a, message),
      });
      await r.body?.cancel();
      if (r.ok) return true;
      console.error('[rappel] refus', new URL(a.endpoint).host, r.status);
      if (r.status === 404 || r.status === 410) { // abonnement mort : on l'oublie
        await sb.from('rappel_abonnes').delete().eq('endpoint', a.endpoint);
        return false;
      }
      if (r.status < 500 && r.status !== 429) return false;
    } catch (e) { console.error('[rappel] réseau', (e as Error).message); }
  }
  return false;
}

/* ─── Jour et heure à Paris ─── */
export function paris(d: Date) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(d).map((x) => [x.type, x.value]));
  return { annee: p.year, jour: `${p.year}-${p.month}-${p.day}`, cle: `${p.day}.${p.month}.${p.year.slice(2)}`, heure: Number(p.hour) };
}

/* Combien d'habitudes restent à cocher aujourd'hui ? */
async function reste(userId: string, t: ReturnType<typeof paris>) {
  const { data, error } = await sb.from('app_state').select('data')
    .eq('user_id', userId).eq('app_id', 'habits-' + t.annee).maybeSingle();
  // Lecture impossible : mieux vaut un rappel de trop qu'un rappel manqué.
  if (error) { console.error('[rappel] lecture', error.message); return -1; }
  const jour = data?.data?.days?.[t.cle] ?? {};
  return aCocher(t.annee).filter((id) => jour[id] !== 1).length;
}

export async function envoiDuSoir(maintenant = new Date()) {
  const t = paris(maintenant);
  if (t.heure !== HEURE) return { envoyes: 0, raison: 'pas 21h à Paris' };
  const { data, error } = await sb.from('rappel_abonnes').select('endpoint, user_id, p256dh, auth')
    .or(`dernier_jour.is.null,dernier_jour.lt.${t.jour}`);
  if (error) throw error;
  let envoyes = 0;
  for (const a of data as Abonne[]) {
    const n = await reste(a.user_id, t);
    if (n === 0) continue;
    const texte = n < 0 ? 'Ouvre Habits pour remplir ta journée.'
      : n === 1 ? 'Il te reste 1 habitude à cocher.' : `Il te reste ${n} habitudes à cocher.`;
    if (await envoyer(a, 'Tes habitudes du jour', texte, t.jour)) {
      envoyes++;
      await sb.from('rappel_abonnes').update({ dernier_jour: t.jour }).eq('endpoint', a.endpoint);
    }
  }
  return { envoyes };
}

/* ─── Abonnements ─── */
// On n'envoie qu'aux vrais services de notifications, jamais à une adresse quelconque.
const SERVICES = /(^|\.)(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;
function adresseValide(e: unknown): e is string {
  try { const u = new URL(e as string); return u.protocol === 'https:' && !u.port && SERVICES.test(u.hostname); }
  catch { return false; }
}
const taille = (s: unknown, n: number) => { try { return deB64u(s as string).length === n; } catch { return false; } };

async function utilisateur(req: Request) {
  const jeton = (req.headers.get('authorization') ?? '').replace(/^Bearer /i, '');
  if (!jeton) return null;
  const { data } = await sb.auth.getUser(jeton);
  return data?.user ?? null;
}

export async function traiter(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return rep({ erreur: 'méthode' }, 405);
  try {
    const b = await req.json().catch(() => ({}));

    if (b.action === 'envoi') {
      if (req.headers.get('x-rappel-jeton') !== (await config()).jeton) return rep({ erreur: 'interdit' }, 401);
      return rep(await envoiDuSoir());
    }
    if (b.action === 'cle') return rep({ cle: (await config()).cle_publique });

    const u = await utilisateur(req);
    if (!u) return rep({ erreur: 'connexion requise' }, 401);

    if (b.action === 'activer') {
      const a = b.abonnement ?? {};
      if (!adresseValide(a.endpoint) || !taille(a.keys?.p256dh, 65) || !taille(a.keys?.auth, 16)) return rep({ erreur: 'abonnement invalide' }, 400);
      const { error } = await sb.from('rappel_abonnes')
        .upsert({ endpoint: a.endpoint, user_id: u.id, p256dh: a.keys.p256dh, auth: a.keys.auth }, { onConflict: 'endpoint' });
      if (error) throw error;
      return rep({ ok: true });
    }
    if (b.action === 'couper') {
      const { error } = await sb.from('rappel_abonnes').delete().eq('user_id', u.id).eq('endpoint', String(b.endpoint));
      if (error) throw error;
      return rep({ ok: true });
    }
    if (b.action === 'essai') {
      const { data, error } = await sb.from('rappel_abonnes').select('endpoint, user_id, p256dh, auth')
        .eq('user_id', u.id).eq('endpoint', String(b.endpoint)).maybeSingle();
      if (error) throw error;
      if (!data) return rep({ erreur: 'appareil inconnu' }, 404);
      const ok = await envoyer(data, 'Le rappel marche', 'Touche-moi pour ouvrir ta journée.', paris(new Date()).jour);
      return ok ? rep({ ok }) : rep({ erreur: 'envoi refusé' }, 502);
    }
    return rep({ erreur: 'action inconnue' }, 400);
  } catch (e) {
    console.error('[rappel]', e);
    return rep({ erreur: 'erreur interne' }, 500);
  }
}

if (!Deno.env.get('RAPPEL_TEST')) Deno.serve(traiter);
