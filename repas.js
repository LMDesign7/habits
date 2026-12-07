/* ═══════════════════════════════════════════════════════════
   REPAS — journal alimentaire, objectif calorique, bilans
   Principe : on écrit ce qu'on mange comme on le dirait
   (« 2 œufs + tartine beurre, café »). L'app reconnaît les
   aliments courants, estime calories et macros, et retient
   chaque correction pour la fois suivante.
   Tout est local d'abord (clé `repas_data`), puis copié dans
   le cloud via cloud-store (appId 'habits-repas').
   ═══════════════════════════════════════════════════════════ */
(function(){
'use strict';

const CLE = 'repas_data';

/* ─────────────────────────────────────────────
   BASE D'ALIMENTS
   Valeurs pour 100 g (ou 100 ml) : kcal, protéines, glucides, lipides.
   Puis : portion par défaut en g, libellé de l'unité, portions
   spécifiques facultatives (tranche, part, bol…).
   Sources : moyennes de la table Ciqual (Anses), arrondies.
   Les féculents sont donnés CUITS ; « cru » multiplie par `cru`.
   ───────────────────────────────────────────── */
const ALIMENTS = [
  // Pains, petit-déjeuner
  ['Pain', 'pain,tartine,tranche pain,pain blanc,pain campagne,pain tradition', 270,9,55,1.5, 30,'tranche'],
  ['Baguette', 'baguette', 270,9,55,1.5, 250,'baguette', {part:60}],
  ['Pain complet', 'pain complet,pain cereales,pain seigle', 250,9,46,2.5, 30,'tranche'],
  ['Pain de mie', 'pain mie', 265,8,49,4, 25,'tranche'],
  ['Pain burger', 'pain burger,bun', 280,9,50,5, 60,'pain'],
  ['Croissant', 'croissant', 410,8,45,21, 50,'croissant'],
  ['Pain au chocolat', 'pain chocolat,chocolatine', 420,7.5,46,23, 65,'pain au chocolat'],
  ['Pain aux raisins', 'pain raisin', 330,6,48,12, 90,'pièce'],
  ['Brioche', 'brioche', 360,8,50,14, 35,'tranche'],
  ['Biscotte', 'biscotte', 400,11,74,6, 9,'biscotte'],
  ['Céréales', 'cereale,corn flakes,special k,chocapic,cereales petit dejeuner', 380,8,78,3, 40,'bol', {bol:50}],
  ['Granola', 'granola,muesli', 430,10,60,15, 45,'portion', {bol:50}],
  ['Flocons d\'avoine', 'flocon avoine,avoine,porridge', 370,13,60,7, 40,'portion', {bol:50}],
  ['Beurre', 'beurre,beurree,beurrees,beurrer', 745,0.7,0.6,82, 10,'noisette'],
  ['Confiture', 'confiture', 250,0.4,60,0.1, 15,'cuillère'],
  ['Miel', 'miel', 320,0.4,80,0, 10,'cuillère'],
  ['Pâte à tartiner', 'nutella,pate tartiner', 540,6,57,31, 15,'cuillère'],
  ['Lait demi-écrémé', 'lait,lait demi ecreme', 46,3.3,4.8,1.6, 200,'verre'],
  ['Lait entier', 'lait entier', 65,3.2,4.7,3.6, 200,'verre'],
  ['Lait végétal', 'lait avoine,lait amande,lait soja,lait vegetal', 45,1,6,1.5, 200,'verre'],
  ['Café', 'cafe,expresso,espresso,cafe noir,allonge', 2,0.1,0,0, 100,'tasse'],
  ['Café au lait', 'cafe lait,cafe creme,latte,cappuccino,flat white', 45,2.8,4,1.8, 250,'tasse'],
  ['Thé', 'the,tisane,infusion', 1,0,0.2,0, 250,'tasse'],
  ['Sucre', 'sucre,morceau sucre', 400,0,100,0, 5,'morceau'],
  ['Jus d\'orange', 'jus orange,jus fruit,jus pomme,jus', 45,0.7,10,0.1, 200,'verre'],
  ['Smoothie', 'smoothie', 55,0.8,12,0.3, 250,'verre'],
  // Laitages
  ['Yaourt nature', 'yaourt,yogourt,yaourt nature', 60,4,5,3, 125,'pot'],
  ['Yaourt aux fruits', 'yaourt fruit,yaourt sucre', 95,3.5,15,2.5, 125,'pot'],
  ['Yaourt grec', 'yaourt grec', 120,5,4,10, 150,'pot'],
  ['Skyr', 'skyr', 60,10,4,0.2, 150,'pot'],
  ['Fromage blanc', 'fromage blanc,faisselle', 75,7,4,3, 100,'pot', {bol:200}],
  ['Crème dessert', 'creme dessert,danette,flan', 130,3,20,4, 125,'pot'],
  // Fruits
  ['Pomme', 'pomme', 54,0.3,12,0.3, 150,'pomme'],
  ['Banane', 'banane', 90,1.1,20,0.3, 120,'banane'],
  ['Orange', 'orange', 47,0.9,9,0.2, 150,'orange'],
  ['Clémentine', 'clementine,mandarine', 45,0.8,9,0.2, 70,'clémentine'],
  ['Poire', 'poire', 55,0.4,12,0.2, 160,'poire'],
  ['Kiwi', 'kiwi', 60,1,11,0.5, 75,'kiwi'],
  ['Fraises', 'fraise', 33,0.7,6,0.3, 150,'barquette', {bol:150}],
  ['Raisin', 'raisin,grappe', 70,0.7,16,0.2, 125,'grappe'],
  ['Ananas', 'ananas', 52,0.5,11,0.2, 150,'portion', {tranche:80}],
  ['Mangue', 'mangue', 65,0.8,14,0.3, 200,'mangue'],
  ['Pêche', 'peche,nectarine,brugnon', 45,1,9,0.2, 150,'pêche'],
  ['Abricot', 'abricot', 48,1,9,0.2, 45,'abricot'],
  ['Fruits rouges', 'myrtille,framboise,fruit rouge,cerise', 45,0.8,9,0.3, 100,'portion', {bol:125}],
  ['Compote', 'compote', 70,0.3,16,0.1, 100,'pot'],
  ['Avocat', 'avocat', 205,2,1.5,20, 150,'avocat'],
  ['Dattes', 'datte', 300,2.5,70,0.4, 8,'datte'],
  // Oléagineux
  ['Amandes', 'amande', 600,21,8,52, 30,'poignée'],
  ['Noix', 'noix,noisette,noix pecan', 690,15,7,65, 30,'poignée'],
  ['Noix de cajou', 'cajou,noix cajou', 590,18,27,46, 30,'poignée'],
  ['Cacahuètes', 'cacahuete,arachide', 600,26,13,49, 30,'poignée'],
  ['Beurre de cacahuète', 'beurre cacahuete,beurre arachide', 620,25,15,50, 15,'cuillère'],
  // Œufs, viandes, poissons
  ['Œuf', 'oeuf,oeuf dur,oeuf plat,oeuf poche,oeuf brouille,oeuf coque', 140,12.5,0.7,9.7, 55,'œuf'],
  ['Omelette', 'omelette', 170,11,1,13.5, 130,'omelette'],
  ['Blanc de poulet', 'poulet,blanc poulet,escalope poulet,filet poulet,aiguillette poulet', 150,31,0,3, 150,'filet'],
  ['Poulet rôti', 'poulet roti,cuisse poulet,pilon', 195,26,0,10, 150,'portion'],
  ['Poulet pané', 'nugget,tender,poulet pane,cordon bleu', 260,15,17,15, 20,'pièce', {portion:120}],
  ['Dinde', 'dinde,escalope dinde', 135,29,0,2, 120,'escalope'],
  ['Steak haché', 'steak hache,hache,boulette', 200,24,0,12, 100,'steak'],
  ['Steak', 'steak,boeuf,bavette,rumsteck,faux filet,roti boeuf', 170,28,0,6.5, 150,'steak'],
  ['Entrecôte', 'entrecote,cote boeuf', 230,25,0,15, 200,'pièce'],
  ['Porc', 'porc,cote porc,filet mignon,roti porc,echine', 210,27,0,11, 150,'portion'],
  ['Jambon blanc', 'jambon,jambon blanc', 115,20,1,3.5, 40,'tranche'],
  ['Jambon cru', 'jambon cru,prosciutto,serrano,jambon bayonne', 240,28,0,14, 20,'tranche'],
  ['Lardons', 'lardon,bacon', 290,15,0.5,25, 50,'portion'],
  ['Saucisson', 'saucisson,rosette', 410,26,2,33, 30,'portion', {tranche:6}],
  ['Chorizo', 'chorizo', 450,24,2,38, 30,'portion', {tranche:5}],
  ['Saucisse', 'saucisse,saucisse toulouse,chipolata', 290,15,1,25, 100,'saucisse'],
  ['Merguez', 'merguez', 300,15,1,26, 60,'merguez'],
  ['Saumon', 'saumon,pave saumon', 200,21,0,13, 130,'pavé'],
  ['Saumon fumé', 'saumon fume', 180,21,0,10.5, 30,'tranche'],
  ['Thon', 'thon,thon naturel', 115,26,0,1, 100,'boîte'],
  ['Thon à l\'huile', 'thon huile', 190,26,0,9, 100,'boîte'],
  ['Poisson blanc', 'poisson,cabillaud,colin,merlu,lieu,dorade,bar,filet poisson', 95,20,0,1.2, 150,'filet'],
  ['Crevettes', 'crevette,gambas', 95,21,0,1, 100,'portion'],
  ['Sardines', 'sardine,maquereau', 210,24,0,13, 90,'boîte'],
  ['Poisson pané', 'poisson pane,fish stick,pane poisson', 210,13,18,9, 50,'pièce'],
  ['Surimi', 'surimi', 105,8,15,1, 17,'bâtonnet'],
  ['Tofu', 'tofu', 120,13,2,7, 100,'portion'],
  // Fromages
  ['Fromage', 'fromage', 350,23,1,28, 30,'portion'],
  ['Emmental', 'emmental,gruyere,comte,beaufort,cheddar,gouda,tomme', 400,28,0,31, 30,'portion'],
  ['Camembert', 'camembert,brie,coulommiers', 300,20,0.5,24, 30,'portion'],
  ['Mozzarella', 'mozzarella,burrata', 250,18,2,19, 125,'boule'],
  ['Chèvre', 'chevre,fromage chevre', 330,20,1,27, 30,'portion'],
  ['Feta', 'feta', 265,14,4,21, 30,'portion'],
  ['Parmesan', 'parmesan,grana padano', 400,33,0,29, 10,'cuillère'],
  ['Fromage râpé', 'fromage rape,rape', 380,27,0,30, 20,'poignée'],
  ['Fromage frais', 'fromage frais,st moret,philadelphia,kiri,boursin,vache qui rit', 240,7,3,22, 30,'portion'],
  // Féculents (cuits)
  ['Pâtes', 'pate,spaghetti,penne,tagliatelle,fusilli,coquillette,macaroni,linguine', 150,5.2,30,0.9, 200,'assiette', {bol:250}, 2.4],
  ['Riz', 'riz,riz blanc,riz basmati,riz thai', 145,3,31,0.3, 180,'assiette', {bol:200}, 2.5],
  ['Riz complet', 'riz complet', 150,3.3,30,1.2, 180,'assiette', {bol:200}, 2.4],
  ['Semoule', 'semoule,couscous graine', 135,4.5,27,0.6, 180,'assiette', {bol:200}, 2.6],
  ['Quinoa', 'quinoa', 120,4.4,21,1.9, 160,'assiette', {bol:180}, 3],
  ['Boulgour', 'boulgour,ble,ebly', 115,3.5,23,0.5, 180,'assiette', {bol:200}, 3],
  ['Pommes de terre', 'pomme terre,patate,pdt,pomme vapeur', 85,2,18,0.1, 150,'pomme de terre'],
  ['Patate douce', 'patate douce', 86,1.6,20,0.1, 150,'patate douce'],
  ['Purée', 'puree', 95,2,13,4, 200,'portion'],
  ['Frites', 'frite', 290,3.5,36,15, 150,'portion', {cornet:150}],
  ['Potatoes', 'potatoes,pomme sautee,pomme terre sautee', 200,3,25,10, 150,'portion'],
  ['Gnocchis', 'gnocchi', 160,4,33,0.5, 200,'assiette'],
  ['Lentilles', 'lentille', 115,9,17,0.4, 180,'portion', null, 2.8],
  ['Pois chiches', 'pois chiche', 140,8,19,2.6, 150,'portion'],
  ['Haricots rouges', 'haricot rouge,haricot blanc,flageolet', 115,8,16,0.5, 150,'portion'],
  ['Nouilles', 'nouille,udon,vermicelle', 140,4,28,1, 200,'portion', {bol:250}],
  // Plats
  ['Pizza', 'pizza', 260,11,30,10, 400,'pizza', {part:110}],
  ['Burger', 'burger,hamburger,cheeseburger,big mac', 250,13,24,11, 220,'burger'],
  ['Kebab', 'kebab,doner,grec,sandwich grec', 230,11,22,11, 350,'kebab'],
  ['Tacos', 'tacos', 240,10,24,12, 400,'tacos'],
  ['Sandwich jambon-beurre', 'sandwich,jambon beurre,sandwich jambon', 270,12,35,9, 250,'sandwich'],
  ['Sandwich poulet', 'sandwich poulet,club sandwich,sandwich thon', 230,12,28,8, 280,'sandwich'],
  ['Croque-monsieur', 'croque monsieur,croque', 260,14,22,13, 180,'croque'],
  ['Panini', 'panini', 260,12,30,10, 200,'panini'],
  ['Wrap', 'wrap,burrito', 220,11,25,8, 250,'wrap'],
  ['Sushis', 'sushi,maki,california,sashimi,california roll', 150,6,28,1.5, 30,'pièce', {portion:250, plateau:300}],
  ['Poke bowl', 'poke,poke bowl,bowl', 140,8,18,4, 400,'bowl'],
  ['Salade composée', 'salade composee,salade pate,salade riz,salade nicoise', 120,6,8,7, 300,'assiette', {bol:300}],
  ['Salade César', 'salade cesar,cesar', 160,10,6,11, 300,'assiette', {bol:300}],
  ['Salade verte', 'salade,salade verte,laitue,mache,roquette', 15,1.2,1.5,0.3, 50,'portion', {bol:80}],
  ['Lasagnes', 'lasagne', 150,8,13,7, 300,'part'],
  ['Hachis parmentier', 'hachis parmentier,parmentier', 130,7,10,7, 300,'part'],
  ['Gratin dauphinois', 'gratin,gratin dauphinois', 140,3,12,9, 200,'part'],
  ['Quiche', 'quiche,tarte salee,quiche lorraine', 260,9,18,17, 150,'part'],
  ['Tartiflette', 'tartiflette,raclette plat', 200,8,12,13, 350,'assiette'],
  ['Raclette', 'raclette', 260,14,12,17, 450,'assiette'],
  ['Pâtes bolognaise', 'bolognaise,bolo,pate bolognaise,spaghetti bolognaise', 140,7,18,4.5, 350,'assiette'],
  ['Pâtes carbonara', 'carbonara,pate carbonara', 190,8,20,9, 350,'assiette'],
  ['Risotto', 'risotto', 150,4,22,5, 300,'assiette'],
  ['Curry', 'curry,curry poulet,tikka masala,butter chicken', 140,12,6,7, 300,'portion'],
  ['Chili con carne', 'chili,chili con carne', 110,9,8,4.5, 300,'assiette'],
  ['Soupe', 'soupe,veloute,potage,gaspacho', 45,1.5,6,1.5, 300,'bol', {bol:300}],
  ['Ramen', 'ramen,pho', 90,5,11,3, 500,'bol', {bol:500}],
  ['Pad thaï', 'pad thai,nouille sautee,wok', 170,7,24,5, 350,'assiette'],
  ['Couscous', 'couscous', 140,8,15,5, 400,'assiette'],
  ['Paella', 'paella', 150,9,17,5, 350,'assiette'],
  ['Blanquette', 'blanquette,boeuf bourguignon,bourguignon,pot feu,ragout', 130,12,3,7, 300,'assiette'],
  ['Crêpe', 'crepe,galette,pancake', 220,6,28,9, 60,'crêpe'],
  // Légumes
  ['Brocolis', 'brocoli,chou fleur,chou', 35,3,4,0.4, 150,'portion'],
  ['Haricots verts', 'haricot vert,haricot', 30,2,4,0.2, 150,'portion'],
  ['Carottes', 'carotte,carotte rapee', 35,0.8,7,0.3, 100,'portion'],
  ['Courgettes', 'courgette,aubergine', 20,1.5,2,0.3, 200,'portion'],
  ['Tomate', 'tomate,tomate cerise', 20,0.9,3,0.2, 120,'tomate'],
  ['Concombre', 'concombre,radis', 13,0.6,2,0.1, 150,'portion'],
  ['Épinards', 'epinard', 30,3,1.5,0.5, 150,'portion'],
  ['Champignons', 'champignon', 25,3,1,0.4, 100,'portion'],
  ['Poivron', 'poivron', 30,1,5,0.3, 150,'poivron'],
  ['Ratatouille', 'ratatouille', 60,1.2,5,4, 200,'portion'],
  ['Légumes', 'legume,poelee legume,legume vapeur,crudite', 50,2,6,2, 200,'portion'],
  ['Maïs', 'mais', 110,3,19,1.5, 100,'portion'],
  ['Petits pois', 'petit pois', 80,5,10,0.4, 150,'portion'],
  ['Oignon', 'oignon,echalote', 40,1,8,0.1, 50,'oignon'],
  // Sauces, matières grasses
  ['Huile', 'huile,huile olive,huile tournesol', 900,0,0,100, 10,'cuillère'],
  ['Vinaigrette', 'vinaigrette,sauce salade', 450,0.2,3,48, 15,'cuillère'],
  ['Mayonnaise', 'mayonnaise,mayo,sauce algerienne,samourai,sauce blanche,sauce burger', 680,1.3,3,73, 15,'cuillère'],
  ['Ketchup', 'ketchup,sauce barbecue,bbq', 110,1.2,25,0.2, 15,'cuillère'],
  ['Sauce tomate', 'sauce tomate,coulis tomate', 50,1.6,7,1.5, 100,'portion'],
  ['Crème fraîche', 'creme fraiche,creme', 300,2.5,3,30, 30,'cuillère'],
  ['Pesto', 'pesto', 450,5,5,45, 20,'cuillère'],
  ['Sauce soja', 'sauce soja,soja', 60,8,6,0.5, 10,'cuillère'],
  ['Houmous', 'houmous,hummus', 280,8,14,21, 30,'cuillère'],
  // Sucré, snacks
  ['Chocolat noir', 'chocolat noir,chocolat', 550,8,30,42, 10,'carré'],
  ['Chocolat au lait', 'chocolat lait', 540,7,57,31, 10,'carré'],
  ['Gâteau', 'gateau,cake,brownie,fondant', 400,5,50,20, 80,'part'],
  ['Cookie', 'cookie', 480,6,62,23, 25,'cookie'],
  ['Biscuits', 'biscuit,petit beurre,gateau sec,prince,bn', 470,7,68,19, 10,'biscuit'],
  ['Barre chocolatée', 'barre chocolatee,snickers,mars,twix,kinder bueno,bounty,kitkat', 500,7,57,26, 45,'barre'],
  ['Barre de céréales', 'barre cereale', 400,6,70,10, 25,'barre'],
  ['Barre protéinée', 'barre proteinee,barre proteine', 360,33,35,12, 55,'barre'],
  ['Whey', 'whey,proteine,shaker,shake proteine', 380,75,8,6, 30,'dose'],
  ['Chips', 'chip', 540,6,50,34, 30,'poignée', {sachet:45, paquet:45}],
  ['Glace', 'glace,sorbet,magnum,cornet glace', 200,3.5,24,10, 60,'boule'],
  ['Tarte', 'tarte,tarte pomme,tarte fruit', 280,4,35,14, 120,'part'],
  ['Viennoiserie sucrée', 'donut,beignet,chausson pomme', 400,6,48,20, 80,'pièce'],
  ['Madeleine', 'madeleine,financier', 450,6,55,23, 25,'madeleine'],
  ['Muffin', 'muffin', 400,5,50,20, 90,'muffin'],
  ['Tiramisu', 'tiramisu,mousse chocolat,creme brulee', 280,6,30,15, 100,'portion'],
  ['Bonbons', 'bonbon,haribo', 340,4,80,0.5, 30,'poignée', {sachet:100}],
  ['Pop-corn', 'pop corn,popcorn', 480,8,60,22, 50,'portion'],
  // Boissons
  ['Eau', 'eau,eau gazeuse,perrier', 0,0,0,0, 250,'verre'],
  ['Soda', 'soda,coca,coca cola,pepsi,fanta,sprite,orangina,oasis', 42,0,10.6,0, 330,'canette'],
  ['Soda zéro', 'coca zero,zero,light,coca light,pepsi max', 0.5,0,0,0, 330,'canette'],
  ['Ice tea', 'ice tea,the glace', 28,0,7,0, 330,'canette'],
  ['Boisson énergisante', 'red bull,monster,energy drink', 45,0,11,0, 250,'canette'],
  ['Bière', 'biere,pinte,blonde', 43,0.4,3.5,0, 250,'demi', {pinte:500}],
  ['Vin', 'vin,vin rouge,vin blanc,rose,champagne', 82,0.1,0.3,0, 125,'verre'],
  ['Alcool fort', 'whisky,vodka,rhum,gin,tequila,pastis', 230,0,0,0, 40,'verre'],
  ['Cocktail', 'cocktail,mojito,spritz,pina colada', 150,0,15,0, 200,'verre'],
];

/* Unités : masse/volume en grammes, puis contenants génériques. */
const UNITES_G = { g:1, gr:1, gramme:1, kg:1000, ml:1, cl:10, dl:100, l:1000, litre:1000 };
const UNITES_CUILLERE = { cs:15, cas:15, 'cuillere soupe':15, cc:5, cac:5, 'cuillere cafe':5, cuillere:10 };
const CONTENANTS = {
  tranche:30, part:120, bol:250, verre:200, assiette:300, poignee:30, portion:null,
  tasse:200, canette:330, morceau:20, carre:6, boule:60, pot:125, sachet:30,
  piece:null, barquette:150, boite:100, cornet:150, plateau:300, pinte:500, paquet:45,
  filet:null, pave:null, dose:30, barre:null, bouteille:500,
};
const NOMBRES = { un:1, une:1, deux:2, trois:3, quatre:4, cinq:5, six:6, sept:7, huit:8, neuf:9, dix:10, douze:12, demi:0.5, demie:0.5, moitie:0.5, quart:0.25, quelques:3, plusieurs:3 };
const MOTS_VIDES = new Set(['de','d','du','des','la','le','les','l','au','aux','a','en','sur','mon','ma','mes','un','une','peu','gros','grosse','grand','grande','petit','petite','bon','bonne','bien','fait','faite','maison','tres','vers','environ','plat','avec','x']);

/* ─────────────────────────────────────────────
   OUTILS TEXTE
   ───────────────────────────────────────────── */
function sansAccents(s){
  return s.toLowerCase()
    .replace(/œ/g,'oe').replace(/æ/g,'ae')
    .normalize('NFD').replace(/[̀-ͯ]/g,'');
}
// Singulier grossier, suffisant pour le français courant.
function sing(t){
  if(t.length > 3 && /(s|x)$/.test(t) && !/(ss|ous|ais|ois|ris|us)$/.test(t)) return t.slice(0,-1);
  return t;
}
function jetons(s){
  return sansAccents(s).replace(/[^a-z0-9]+/g,' ').trim().split(' ').filter(Boolean).map(sing);
}
function cleTexte(s){
  return jetons(s).filter(t=>!MOTS_VIDES.has(t) && !/^\d/.test(t) && !(t in NOMBRES) && !(t in UNITES_G) && !(t in CONTENANTS)).join(' ');
}
function cleLabel(s){ return jetons(s).filter(t=>!MOTS_VIDES.has(t)).join(' '); }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
const fmt = n => Math.round(n).toLocaleString('fr-FR');
const fmt1 = n => (Math.round(n*10)/10).toLocaleString('fr-FR');

/* Index : pour chaque alias, sa suite de jetons (mots vides retirés). */
function indexer(entree){
  const [label, alias, k,p,g,l, portion, unite, unites, cru] = entree;
  const seqs = alias.split(',').map(a=>jetons(a).filter(t=>!MOTS_VIDES.has(t))).filter(s=>s.length);
  return { label, seqs, per100:[k,p,g,l], portion, unite, unites:unites||{}, cru:cru||1 };
}
const INDEX = ALIMENTS.map(indexer);
const LIQUIDES = new Set(['verre','tasse','canette','demi']);
const PAINS = new Set(['Pain','Baguette','Pain complet','Pain de mie','Pain burger']);
const COMPLETS = new Set(['Burger','Kebab','Tacos','Sandwich jambon-beurre','Sandwich poulet','Croque-monsieur','Panini','Wrap']);

/* ─────────────────────────────────────────────
   DONNÉES
   ───────────────────────────────────────────── */
const PROFIL_DEFAUT = {
  sexe:'h', naissance:'2000-12-28', taille:171, poids:83,
  activite:1.2, objectif:1650, proteines:135,
};
let data = lire();

function lire(){
  try {
    const d = JSON.parse(localStorage.getItem(CLE) || 'null');
    return normaliser(d);
  } catch(e){ console.error('repas: lecture impossible', e); return normaliser(null); }
}
function normaliser(d){
  if(!d || typeof d !== 'object' || Array.isArray(d)) d = {};
  d.profil = Object.assign({}, PROFIL_DEFAUT, d.profil || {});
  if(!d.jours || typeof d.jours !== 'object' || Array.isArray(d.jours)) d.jours = {};
  if(!d.perso || typeof d.perso !== 'object' || Array.isArray(d.perso)) d.perso = {};
  return d;
}

let dernierPousse = null;
function persister(){
  const c = window.canon ? window.canon(data) : data;
  const json = JSON.stringify(c);
  try { localStorage.setItem(CLE, json); }
  catch(e){ console.error(e); window.showSync && showSync('Sauvegarde impossible ✗','error'); return; }
  if(typeof cloudCanPush === 'function' && !cloudCanPush()){
    if(typeof pushQueue === 'object') pushQueue.repas = true;
    return;
  }
  if(json === dernierPousse) return;
  dernierPousse = json;
  if(window.cloudRepas) window.cloudRepas.save(c);
}

/* ─────────────────────────────────────────────
   OBJECTIFS
   ───────────────────────────────────────────── */
function age(p, ref){
  const n = new Date(p.naissance + 'T12:00:00'); const r = ref || new Date();
  let a = r.getFullYear() - n.getFullYear();
  if(r.getMonth() < n.getMonth() || (r.getMonth()===n.getMonth() && r.getDate() < n.getDate())) a--;
  return isFinite(a) ? a : 25;
}
// Mifflin-St Jeor, la formule la plus juste chez l'adulte sédentaire.
function metabolisme(p, ref){
  const b = 10*p.poids + 6.25*p.taille - 5*age(p, ref);
  return p.sexe === 'f' ? b - 161 : b + 5;
}
function depense(p, ref){ return metabolisme(p, ref) * (p.activite || 1.2); }
function cibles(p){
  const kcal = p.objectif;
  const prot = p.proteines;
  const lip  = Math.round(kcal * 0.28 / 9);
  const glu  = Math.max(0, Math.round((kcal - prot*4 - lip*9) / 4));
  return { kcal, p:prot, g:glu, l:lip };
}

/* Activités : MET (Ainsworth, Compendium of Physical Activities).
   On compte la dépense NETTE (MET − 1) : le repos est déjà dans la dépense de base. */
const SPORTS = {
  padel:   { nom:'Padel', met:6 },
  marche:  { nom:'Marche', met:4 },
  course:  { nom:'Course', met:9.5 },
  muscu:   { nom:'Musculation', met:5 },
  velo:    { nom:'Vélo', met:7 },
  foot:    { nom:'Foot', met:7 },
};
function kcalSport(type, min, poids){
  const s = SPORTS[type] || SPORTS.padel;
  return Math.round((s.met - 1) * poids * min / 60);
}

/* ─────────────────────────────────────────────
   ESTIMATION
   ───────────────────────────────────────────── */
function lireNombre(t){
  if(t in NOMBRES) return NOMBRES[t];
  if(/^\d+\/\d+$/.test(t)){ const [a,b] = t.split('/').map(Number); return b ? a/b : null; }
  if(/^\d+([.,]\d+)?$/.test(t)) return parseFloat(t.replace(',','.'));
  return null;
}

/* Découpe une ligne en morceaux : « 2 œufs + tartine beurre, café ». */
function decouper(texte){
  return texte
    .replace(/½/g,' 1/2 ').replace(/¼/g,' 1/4 ').replace(/¾/g,' 3/4 ')
    .split(/\n|\+|(?<!\d),|,(?!\d)|;|\bpuis\b|\bet\b|\bavec\b|\bplus\b/i)
    .map(s=>s.trim()).filter(Boolean);
}

/* Index personnel : chaque correction de Lucas devient un aliment. */
function indexPerso(){
  return Object.entries(data.perso).map(([cle, v]) => ({
    label: v.label, seqs:[cle.split(' ')], perso:true, cle,
    per100: v.base === 'g' ? [v.kcal, v.p, v.g, v.l] : null,
    unitaire: v.base === 'g' ? null : [v.kcal, v.p, v.g, v.l],
    portion: v.portion || 100, unite: v.unite || 'portion', unites:{}, cru:1,
  }));
}

function trouver(tok, index){
  // Correspondances les plus longues d'abord, sans chevauchement.
  const prises = new Array(tok.length).fill(false);
  const trouves = [];
  const candidats = [];
  index.forEach(a => a.seqs.forEach(seq => candidats.push([a, seq])));
  candidats.sort((x,y)=> (y[0].perso?1:0)-(x[0].perso?1:0) || y[1].length - x[1].length);
  for(const [a, seq] of candidats){
    for(let i=0; i + seq.length <= tok.length; i++){
      let ok = true;
      for(let j=0; j<seq.length; j++) if(prises[i+j] || tok[i+j] !== seq[j]){ ok = false; break; }
      if(ok){
        for(let j=0; j<seq.length; j++) prises[i+j] = true;
        trouves.push({ a, pos:i });
        break;
      }
    }
  }
  trouves.sort((x,y)=>x.pos-y.pos);
  return { trouves, reste: tok.filter((t,i)=>!prises[i] && !MOTS_VIDES.has(t)) };
}

function estimerMorceau(brut){
  const s = sansAccents(brut)
    .replace(/(\d)\s*x\b/g,'$1 ').replace(/\bx\s*(\d)/g,'$1 ')
    .replace(/(\d)([a-z])/g,'$1 $2')
    .replace(/c\.?\s?a\.?\s?s\b|cuilleres? a soupe/g,'cs')
    .replace(/c\.?\s?a\.?\s?c\b|cuilleres? a cafe/g,'cc');
  const tokBruts = s.replace(/[^a-z0-9/.,]+/g,' ').trim().split(' ').filter(Boolean);

  // Quantité et unité
  let n = null, grammes = null, contenant = null, volume = false;
  for(let i=0; i<tokBruts.length; i++){
    const v = lireNombre(tokBruts[i].replace(/[.,]$/,''));
    if(v == null) continue;
    if(n == null) n = v; else n = n * v;   // « 2 demi » → 1
    const u = sing(tokBruts[i+1] || '');
    const u2 = u + ' ' + sing(tokBruts[i+2]||'');
    if(u in UNITES_G){ grammes = v * UNITES_G[u]; volume = /^(ml|cl|dl|l|litre)$/.test(u); n = null; break; }
    if(u2 in UNITES_CUILLERE){ contenant = { g: UNITES_CUILLERE[u2] }; break; }
    if(u in UNITES_CUILLERE){ contenant = { g: UNITES_CUILLERE[u] }; break; }
    if(u in CONTENANTS){ contenant = { nom:u }; break; }
  }
  if(!contenant && grammes == null){
    // « bol de céréales », « assiette de pâtes » sans nombre
    for(const t of tokBruts.map(sing)){
      if(t in CONTENANTS && t !== 'portion'){ contenant = { nom:t }; break; }
      if(t in UNITES_CUILLERE){ contenant = { g:UNITES_CUILLERE[t] }; break; }
    }
  }
  const taille = /\bpetite?s?\b(?!\s+pois)/.test(s) ? 0.7 : /\b(grande?s?|grosse?s?|xl|maxi)\b/.test(s) ? 1.35 : 1;
  const cru = /\b(crue?s?|secs?|seches?)\b/.test(s);

  const tok = jetons(s).filter(t=>!/^\d/.test(t) && !(t in NOMBRES) && !(t in UNITES_G) && !(t in UNITES_CUILLERE) && !(t in CONTENANTS)
    && !MOTS_VIDES.has(t) && !['cru','crue','sec','seche','cuillere','soupe'].includes(t));
  let { trouves } = trouver(tok, indexPerso().concat(INDEX));
  // Un sandwich, un burger… contient déjà son pain : on ne le compte pas deux fois.
  if(trouves.some(x => COMPLETS.has(x.a.label))) trouves = trouves.filter(x => !PAINS.has(x.a.label));
  const nb = n == null ? 1 : n;

  if(!trouves.length){
    const cle = cleTexte(brut);
    return [{ label: brut.trim(), cle, n:nb, inconnu:true, kcal:null, p:0, g:0, l:0, detail:'' }];
  }

  return trouves.map(({a}, i) => {
    let g, vals, detail;
    if(a.unitaire){
      // Aliment personnel mémorisé par portion
      const q = i === 0 ? nb * taille : nb;
      vals = a.unitaire.map(v => v * q);
      detail = q === 1 ? '' : `× ${fmt1(q)}`;
      return { label:a.label, cle:a.cle, n:q, perso:true, gram:null, kcal:vals[0], p:vals[1], glu:vals[2], l:vals[3], detail };
    }
    if(i === 0 && grammes != null) g = grammes;
    else if(i === 0 && contenant){
      const parUnite = contenant.g != null ? contenant.g
        : (a.unites[contenant.nom] || CONTENANTS[contenant.nom] || a.portion);
      g = nb * parUnite * taille;
    } else g = nb * a.portion * (i === 0 ? taille : 1);
    const k = (cru && a.cru > 1 && i === 0) ? a.cru : 1;
    vals = a.per100.map(v => v * g / 100 * k);
    const unite = contenant && contenant.nom && i === 0 ? contenant.nom : a.unite;
    const liquide = LIQUIDES.has(a.unite) || (volume && i === 0);
    detail = (grammes != null && i === 0) || (contenant && contenant.g != null && i === 0)
      ? `${fmt(g)} ${liquide ? 'ml' : 'g'}`
      : `${fmt1(nb)} ${unite}${nb > 1 && !/s$/.test(unite) ? 's' : ''} · ${fmt(g)} ${liquide ? 'ml' : 'g'}`;
    if(cru && a.cru > 1 && i === 0) detail += ' cru';
    const cle = a.perso ? a.cle : (trouves.length > 1 ? cleLabel(a.label) : (cleTexte(brut) || cleLabel(a.label)));
    return { label:a.label, cle, n:nb, gram:g, parGramme: grammes != null && i === 0, perso:!!a.perso,
             kcal:vals[0], p:vals[1], glu:vals[2], l:vals[3], detail };
  }).map(x => ({ label:x.label, cle:x.cle, n:x.n, grammes:x.gram, parGramme:x.parGramme,
                 perso:x.perso, kcal:x.kcal, p:x.p, g:x.glu, l:x.l, detail:x.detail }));
}

function estimer(texte){
  const items = [];
  decouper(texte).forEach(m => estimerMorceau(m).forEach(it => items.push(it)));
  return items.map(it => ({
    label: it.label, cle: it.cle, n: it.n, detail: it.detail || '',
    parGramme: !!it.parGramme, grammes: it.grammes || null,
    inconnu: !!it.inconnu, perso: !!it.perso,
    kcal: it.kcal == null ? null : Math.round(it.kcal),
    p: Math.round((it.p||0)*10)/10, g: Math.round((it.g||0)*10)/10, l: Math.round((it.l||0)*10)/10,
  }));
}

/* Mémorise une correction : la prochaine saisie identique en tiendra compte. */
function memoriser(it, kcal, prot){
  if(!it.cle) return;
  kcal = Math.max(0, +kcal || 0);
  prot = prot == null || prot === '' ? (it.inconnu ? 0 : it.p * (it.kcal ? kcal / it.kcal : 1)) : Math.max(0, +prot);
  // Glucides et lipides : on garde les proportions connues, sinon moitié-moitié.
  let g, l;
  if(!it.inconnu && it.kcal){
    const r = kcal / it.kcal; g = it.g * r; l = it.l * r;
  } else {
    const reste = Math.max(0, kcal - prot*4); g = reste*0.5/4; l = reste*0.5/9;
  }
  const div = it.parGramme ? (it.grammes||100)/100 : (it.n || 1);
  data.perso[it.cle] = {
    label: it.inconnu ? capitaliser(it.cle) : it.label,
    base: it.parGramme ? 'g' : 'unite',
    kcal: Math.round(kcal/div*10)/10, p: Math.round(prot/div*10)/10,
    g: Math.round(g/div*10)/10, l: Math.round(l/div*10)/10,
  };
  persister();
}
function capitaliser(s){ return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

/* ─────────────────────────────────────────────
   DATES ET TOTAUX
   ───────────────────────────────────────────── */
const JOURS = ['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
const MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
const MOMENTS = [
  { id:'matin', nom:'Petit-déjeuner', court:'Petit-déj' },
  { id:'midi',  nom:'Déjeuner',       court:'Déjeuner' },
  { id:'gouter',nom:'Collation',      court:'Collation' },
  { id:'soir',  nom:'Dîner',          court:'Dîner' },
];
const cleJour = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const depuisCle = k => { const [y,m,d] = k.split('-').map(Number); return new Date(y, m-1, d, 12); };
const memeJour = (a,b) => cleJour(a) === cleJour(b);
function momentAuto(){
  const h = new Date().getHours() + new Date().getMinutes()/60;
  if(h < 10.5) return 'matin';
  if(h < 15.5) return 'midi';
  if(h < 18.5) return 'gouter';
  if(h < 22.5) return 'soir';
  return 'gouter';
}

function jour(k){ return data.jours[k] || { repas:[], sport:[] }; }
function totalRepas(r){ return r.items.reduce((t,i)=>({ kcal:t.kcal+(i.kcal||0), p:t.p+i.p, g:t.g+i.g, l:t.l+i.l }), {kcal:0,p:0,g:0,l:0}); }
function totalJour(k){
  const j = jour(k);
  const t = { kcal:0, p:0, g:0, l:0, sport:0, n:j.repas.length };
  j.repas.forEach(r => { const x = totalRepas(r); t.kcal+=x.kcal; t.p+=x.p; t.g+=x.g; t.l+=x.l; });
  (j.sport||[]).forEach(s => t.sport += s.kcal);
  t.budget = data.profil.objectif + t.sport;
  return t;
}
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2,6);

/* ─────────────────────────────────────────────
   ÉTAT DE L'ÉCRAN
   ───────────────────────────────────────────── */
let dateSel = new Date();
let vue = 'journal';
let momentSel = null;          // null = automatique
let apercu = [];
let semaineDecalage = 0;
let editionId = null, editionItems = null, editionMoment = null;

/* ─────────────────────────────────────────────
   RENDU — JOURNAL
   ───────────────────────────────────────────── */
function render(){
  const page = document.getElementById('pageRepas');
  if(!page) return;
  const d = dateSel;
  document.getElementById('rpDateMain').textContent = memeJour(d, new Date()) ? "Aujourd'hui"
    : capitaliser(JOURS[d.getDay()]) + ' ' + d.getDate();
  document.getElementById('rpDateSec').textContent = `${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`;
  renderSemaine();
  document.getElementById('rpSegJournal').classList.toggle('active', vue==='journal');
  document.getElementById('rpSegBilan').classList.toggle('active', vue==='bilan');
  document.getElementById('rpJournal').style.display = vue==='journal' ? '' : 'none';
  document.getElementById('rpBilan').style.display = vue==='bilan' ? '' : 'none';
  if(vue === 'journal'){ renderResume(); renderSaisie(); renderListe(); renderSport(); }
  else renderBilan();
}

function renderSemaine(){
  const nav = document.getElementById('rpWeek'); nav.innerHTML = '';
  const today = new Date(), start = new Date(today); start.setDate(today.getDate()-6);
  const labels = ['dim','lun','mar','mer','jeu','ven','sam'];
  for(let i=0;i<7;i++){
    const d = new Date(start); d.setDate(start.getDate()+i);
    const k = cleJour(d), t = totalJour(k);
    const el = document.createElement('button');
    el.className = 'day-pill' + (memeJour(d, dateSel) ? ' active' : '') + (t.n ? ' has-data' : '');
    el.innerHTML = `<span class="d-label">${labels[d.getDay()]}</span><span class="d-num">${d.getDate()}</span><span class="d-indicator"></span>`;
    el.setAttribute('aria-label', `${JOURS[d.getDay()]} ${d.getDate()}`);
    el.onclick = () => { dateSel = d; semaineDecalage = 0; render(); };
    nav.appendChild(el);
  }
}

function renderResume(){
  const k = cleJour(dateSel), t = totalJour(k), c = cibles(data.profil);
  const reste = t.budget - t.kcal;
  const pct = Math.min(1, t.kcal / t.budget);
  const C = 2 * Math.PI * 46;
  const depasse = reste < 0;
  document.getElementById('rpResume').innerHTML = `
    <div class="rp-sum-top">
      <div class="rp-ring">
        <svg width="112" height="112" viewBox="0 0 112 112" aria-hidden="true">
          <defs><linearGradient id="rpGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF9A4D"/><stop offset=".52" stop-color="#F6662A"/><stop offset="1" stop-color="#E2400F"/></linearGradient></defs>
          <circle cx="56" cy="56" r="46" class="rp-ring-bg"/>
          <circle cx="56" cy="56" r="46" class="rp-ring-fill${depasse?' over':''}" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C*(1-pct)).toFixed(1)}"/>
        </svg>
        <div class="rp-ring-txt">
          <div class="rp-ring-num">${fmt(Math.abs(reste))}</div>
          <div class="rp-ring-lab">${depasse ? 'en trop' : 'restantes'}</div>
        </div>
      </div>
      <div class="rp-sum-side">
        <div class="rp-kv"><span>Mangé</span><b>${fmt(t.kcal)}</b></div>
        <div class="rp-kv"><span>Objectif</span><b>${fmt(data.profil.objectif)}</b></div>
        ${t.sport ? `<div class="rp-kv"><span>Activité</span><b>+ ${fmt(t.sport)}</b></div>` : ''}
        <div class="rp-kv rp-kv-unit">kcal</div>
      </div>
    </div>
    <div class="rp-macros">
      ${macro('Protéines', t.p, c.p, true)}
      ${macro('Glucides', t.g, c.g)}
      ${macro('Lipides', t.l, c.l)}
    </div>`;
}
function macro(nom, v, cible, cle){
  const pct = Math.min(100, cible ? v / cible * 100 : 0);
  return `<div class="rp-macro${cle?' key':''}">
    <div class="rp-macro-name">${nom}</div>
    <div class="rp-macro-val"><b>${fmt(v)}</b> / ${fmt(cible)} g</div>
    <div class="rp-macro-bar"><div style="width:${pct}%"></div></div>
  </div>`;
}

function renderSaisie(){
  const m = momentSel || momentAuto();
  document.getElementById('rpMoments').innerHTML = MOMENTS.map(x =>
    `<button class="rp-chip${x.id===m?' on':''}" onclick="Repas.choisirMoment('${x.id}')">${x.court}</button>`).join('');
  renderApercu();
  renderRecents();
}

function renderApercu(){
  const box = document.getElementById('rpApercu');
  const btn = document.getElementById('rpAjouter');
  if(!apercu.length){ box.innerHTML = ''; btn.disabled = true; btn.textContent = 'Ajouter au journal'; return; }
  const tot = apercu.reduce((s,i)=>s+(i.kcal||0),0);
  const prot = apercu.reduce((s,i)=>s+i.p,0);
  const manque = apercu.some(i=>i.kcal==null);
  box.innerHTML = apercu.map((it, i) => `
    <div class="rp-item${it.inconnu?' unknown':''}">
      <div class="rp-item-body">
        <div class="rp-item-name">${esc(it.label)}${it.perso?'<span class="rp-tag">mémorisé</span>':''}</div>
        <div class="rp-item-sub">${it.inconnu ? 'Pas reconnu. Indique les kcal, je retiendrai.' : esc(it.detail) + (it.detail?' · ':'') + fmt1(it.p) + ' g prot.'}</div>
      </div>
      <label class="rp-num">
        <input type="number" inputmode="numeric" min="0" value="${it.kcal==null?'':it.kcal}" placeholder="?" aria-label="Calories de ${esc(it.label)}"
          onchange="Repas.corriger(${i}, this.value)">
        <span>kcal</span>
      </label>
    </div>`).join('') +
    `<div class="rp-apercu-tot"><span>Estimation</span><b>${fmt(tot)} kcal · ${fmt(prot)} g prot.</b></div>`;
  btn.disabled = manque;
  btn.textContent = manque ? 'Complète les kcal manquantes' : `Ajouter · ${fmt(tot)} kcal`;
}

function renderRecents(){
  const vus = new Set(), rec = [];
  Object.keys(data.jours).sort().reverse().some(k => {
    data.jours[k].repas.slice().reverse().forEach(r => {
      const c = r.texte.trim().toLowerCase();
      if(!vus.has(c) && rec.length < 6){ vus.add(c); rec.push(r); }
    });
    return rec.length >= 6;
  });
  const el = document.getElementById('rpRecents');
  el.innerHTML = rec.length ? `<div class="rp-mini-label">Déjà mangé</div><div class="rp-recents-row">` + rec.map(r =>
    `<button class="rp-recent" onclick="Repas.reprendre('${r.id}')"><span>${esc(r.texte)}</span><b>${fmt(totalRepas(r).kcal)}</b></button>`).join('') + '</div>' : '';
}

function renderListe(){
  const j = jour(cleJour(dateSel));
  const el = document.getElementById('rpListe');
  if(!j.repas.length){
    el.innerHTML = `<div class="rp-empty">Rien de noté pour ce jour.<br>Écris ce que tu manges, comme tu le dirais.</div>`;
    return;
  }
  el.innerHTML = MOMENTS.map(m => {
    const rs = j.repas.filter(r => r.moment === m.id);
    if(!rs.length) return '';
    const tot = rs.reduce((s,r)=>s+totalRepas(r).kcal,0);
    return `<div class="rp-group">
      <div class="rp-group-head"><span>${m.nom}</span><span>${fmt(tot)} kcal</span></div>
      ${rs.map(r => { const t = totalRepas(r); return `
        <button class="rp-meal" onclick="Repas.ouvrirEdition('${r.id}')">
          <div class="rp-meal-body">
            <div class="rp-meal-txt">${esc(r.texte)}</div>
            <div class="rp-meal-sub">${r.heure ? r.heure + ' · ' : ''}${fmt(t.p)} g prot. · ${fmt(t.g)} g gluc. · ${fmt(t.l)} g lip.</div>
          </div>
          <div class="rp-meal-kcal">${fmt(t.kcal)}</div>
        </button>`; }).join('')}
    </div>`;
  }).join('');
}

function renderSport(){
  const j = jour(cleJour(dateSel));
  const el = document.getElementById('rpSport');
  el.innerHTML = `
    <div class="rp-card-head"><span>Activité</span>${(j.sport||[]).length ? `<span class="rp-head-num">+ ${fmt(j.sport.reduce((s,x)=>s+x.kcal,0))} kcal</span>` : ''}</div>
    ${(j.sport||[]).map(s => `
      <div class="rp-sport-row">
        <div><div class="rp-meal-txt">${esc((SPORTS[s.type]||{nom:s.type}).nom)}</div><div class="rp-meal-sub">${s.min} min · ajoutées à ton budget du jour</div></div>
        <div class="rp-meal-kcal">${fmt(s.kcal)}</div>
        <button class="rp-x" aria-label="Retirer" onclick="Repas.retirerSport('${s.id}')">${ICONE_X}</button>
      </div>`).join('')}
    <button class="ghost-btn rp-add-sport" onclick="Repas.ouvrirSport()">Ajouter une séance</button>`;
}
const ICONE_X = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

/* ─────────────────────────────────────────────
   RENDU — BILAN
   ───────────────────────────────────────────── */
function verdictJour(k){
  const t = totalJour(k), c = cibles(data.profil);
  const aujourdhui = k === cleJour(new Date());
  const ecart = t.kcal - t.budget;
  const j = jour(k);
  const lignes = [];
  let titre, etat;
  if(!t.n){ return { titre:'Pas de saisie', etat:'vide', lignes:['Aucun repas noté ce jour-là.'] }; }
  if(aujourdhui && ecart < 0){
    titre = `Encore ${fmt(-ecart)} kcal`; etat = 'encours';
    lignes.push(`Journée en cours. Tu es à ${Math.round(t.kcal / t.budget * 100)} % de ton budget.`);
  } else if(ecart <= 50){
    titre = 'Objectif tenu'; etat = 'ok';
    lignes.push(ecart < -400 ? `Tu es ${fmt(-ecart)} kcal sous ton objectif. Un peu bas : manger trop peu fait aussi perdre du muscle.`
      : `${fmt(t.kcal)} kcal pour un budget de ${fmt(t.budget)}.`);
  } else {
    titre = `Dépassé de ${fmt(ecart)} kcal`; etat = 'ko';
  }
  // Ce qui a pesé
  const parMoment = MOMENTS.map(m => ({ m, kcal: j.repas.filter(r=>r.moment===m.id).reduce((s,r)=>s+totalRepas(r).kcal,0) })).filter(x=>x.kcal);
  parMoment.sort((a,b)=>b.kcal-a.kcal);
  if(parMoment.length > 1 && etat !== 'vide'){
    const top = parMoment[0];
    lignes.push(`Le ${top.m.nom.toLowerCase()} pèse ${Math.round(top.kcal / t.kcal * 100)} % de la journée (${fmt(top.kcal)} kcal).`);
  }
  const items = [];
  j.repas.forEach(r => r.items.forEach(i => items.push(i)));
  items.sort((a,b)=>(b.kcal||0)-(a.kcal||0));
  if(etat === 'ko' && items[0]) lignes.push(`Le plus lourd : ${items[0].label.toLowerCase()}, ${fmt(items[0].kcal)} kcal.`);
  if(t.sport) lignes.push(`Ton activité t'a donné ${fmt(t.sport)} kcal de plus.`);
  // Protéines
  const manque = c.p - t.p;
  if(manque > 15) lignes.push(`Protéines : ${fmt(t.p)} g sur ${fmt(c.p)}. Il en manque ${fmt(manque)} g${aujourdhui ? ' : un skyr (15 g) ou un filet de poulet (45 g) aident.' : '.'}`);
  else lignes.push(`Protéines : ${fmt(t.p)} g, objectif atteint.`);
  return { titre, etat, lignes, parMoment, t };
}


function renderBilan(){
  const k = cleJour(dateSel);
  const v = verdictJour(k);
  const p = data.profil;
  const jourTitre = memeJour(dateSel, new Date()) ? "Aujourd'hui" : `${capitaliser(JOURS[dateSel.getDay()])} ${dateSel.getDate()} ${MOIS[dateSel.getMonth()]}`;

  // Répartition par repas
  const rep = v.parMoment && v.t && v.t.kcal ? `<div class="rp-split">${v.parMoment.slice().sort((a,b)=>MOMENTS.indexOf(a.m)-MOMENTS.indexOf(b.m)).map((x,i)=>
      `<div class="rp-split-seg s${MOMENTS.indexOf(x.m)}" style="flex:${x.kcal}"></div>`).join('')}</div>
    <div class="rp-split-legend">${MOMENTS.map((m,i)=>{ const x = v.parMoment.find(y=>y.m===m); return x ? `<span><i class="s${i}"></i>${m.nom} ${fmt(x.kcal)}</span>` : ''; }).join('')}</div>` : '';

  const jourHtml = `
    <div class="rp-card">
      <div class="rp-card-head"><span>${jourTitre}</span></div>
      <div class="rp-verdict ${v.etat}">${esc(v.titre)}</div>
      ${rep}
      <ul class="rp-lines">${v.lignes.map(l=>`<li>${esc(l)}</li>`).join('')}</ul>
    </div>`;

  // Sept jours glissants, jusqu'à aujourd'hui (ou par tranches de 7 en arrière)
  const finSem = new Date(); finSem.setHours(12,0,0,0); finSem.setDate(finSem.getDate() + 7*semaineDecalage);
  const jours = []; for(let i=6;i>=0;i--){ const d = new Date(finSem); d.setDate(finSem.getDate()-i); jours.push(d); }
  const auj = cleJour(new Date());
  const stats = jours.map(d => { const kk = cleJour(d); return { d, k:kk, t: totalJour(kk), futur: kk > auj, encours: kk === auj }; });
  const saisis = stats.filter(s => s.t.n && !s.futur);
  const complets = saisis.filter(s => !s.encours);
  const max = Math.max(p.objectif * 1.35, ...stats.map(s => Math.max(s.t.kcal, s.t.budget)));
  const lab = ['D','L','M','M','J','V','S'];
  const barres = stats.map((s,i) => {
    const h = s.t.kcal / max * 100, g = s.t.budget / max * 100;
    const cls = !s.t.n ? 'none' : s.encours ? 'live' : (s.t.kcal <= s.t.budget + 50 ? 'ok' : 'ko');
    return `<button class="rp-bar-col${cleJour(dateSel)===s.k?' sel':''}" ${s.futur?'disabled':''} onclick="Repas.allerA('${s.k}')" aria-label="${JOURS[s.d.getDay()]} ${s.d.getDate()} : ${fmt(s.t.kcal)} kcal">
      <div class="rp-bar-area">
        <div class="rp-bar-goal" style="bottom:${g}%"></div>
        <div class="rp-bar ${cls}" style="height:${s.t.n ? Math.max(3,h) : 0}%"></div>
      </div>
      <div class="rp-bar-lab">${lab[s.d.getDay()]}</div>
    </button>`;
  }).join('');

  const fin = jours[6];
  const titreSem = semaineDecalage === 0 ? '7 derniers jours'
    : `Du ${jours[0].getDate()} ${jours[0].getMonth()!==fin.getMonth()?MOIS[jours[0].getMonth()]+' ':''}au ${fin.getDate()} ${MOIS[fin.getMonth()]}`;

  let semHtml;
  if(!saisis.length){
    semHtml = `<div class="rp-empty" style="padding:18px 0 6px">Aucun repas noté sur ces 7 jours.</div>`;
  } else {
    const base = complets.length ? complets : saisis;
    const moy = base.reduce((s,x)=>s+x.t.kcal,0) / base.length;
    const moyP = base.reduce((s,x)=>s+x.t.p,0) / base.length;
    const tenus = complets.filter(s => s.t.kcal <= s.t.budget + 50).length;
    const tdee = depense(p);
    const deficit = complets.reduce((s,x)=> s + (tdee + x.t.sport - x.t.kcal), 0);
    const kg = deficit / 7700;
    const sportTot = saisis.reduce((s,x)=>s+x.t.sport,0);
    // Aliments qui ont le plus pesé
    const agg = {};
    saisis.forEach(s => jour(s.k).repas.forEach(r => r.items.forEach(i => {
      agg[i.label] = agg[i.label] || { kcal:0, n:0 }; agg[i.label].kcal += i.kcal||0; agg[i.label].n++;
    })));
    const top = Object.entries(agg).sort((a,b)=>b[1].kcal-a[1].kcal).slice(0,3);
    const lignes = [];
    if(complets.length){
      lignes.push(`${tenus} jour${tenus>1?'s':''} sur ${complets.length} dans l'objectif.`);
      lignes.push(kg > 0.05 ? `Déficit cumulé : ${fmt(deficit)} kcal, soit environ ${fmt1(kg)} kg de gras en moins.`
        : kg < -0.05 ? `Excédent cumulé : ${fmt(-deficit)} kcal, soit environ ${fmt1(-kg)} kg en plus.`
        : `Tu es à l'équilibre : ni perte ni prise cette semaine.`);
    } else lignes.push('Le bilan se précise à chaque journée terminée.');
    lignes.push(moyP >= p.proteines - 10 ? `Protéines au rendez-vous : ${fmt(moyP)} g par jour en moyenne.`
      : `Protéines : ${fmt(moyP)} g par jour en moyenne pour ${fmt(p.proteines)} visés. C'est le levier pour garder le muscle.`);
    if(sportTot) lignes.push(`Activité : ${fmt(sportTot)} kcal dépensées en plus.`);
    const manquants = stats.filter(s=>!s.futur && !s.encours && !s.t.n).length;
    if(manquants) lignes.push(`${manquants} jour${manquants>1?'s':''} sans saisie, non compté${manquants>1?'s':''} dans le bilan.`);

    semHtml = `
      <div class="rp-week-stats">
        <div class="rp-stat"><div class="rp-stat-num">${fmt(moy)}</div><div class="rp-stat-lab">kcal / jour</div></div>
        <div class="rp-stat"><div class="rp-stat-num">${complets.length ? tenus + '/' + complets.length : '—'}</div><div class="rp-stat-lab">jours tenus</div></div>
        <div class="rp-stat"><div class="rp-stat-num">${complets.length ? (kg>0?'−':'+') + fmt1(Math.abs(kg)) : '—'}</div><div class="rp-stat-lab">kg estimés</div></div>
      </div>
      <ul class="rp-lines">${lignes.map(l=>`<li>${esc(l)}</li>`).join('')}</ul>
      ${top.length ? `<div class="rp-mini-label" style="margin-top:16px">Ce qui a le plus pesé</div>
        <div class="rp-top">${top.map(([n,x])=>`<div class="rp-top-row"><span>${esc(n)}</span><span>${x.n > 1 ? x.n + ' fois · ' : ''}${fmt(x.kcal)} kcal</span></div>`).join('')}</div>` : ''}`;
  }

  document.getElementById('rpBilan').innerHTML = jourHtml + `
    <div class="rp-card">
      <div class="rp-card-head">
        <button class="rp-nav" onclick="Repas.semaine(-1)" aria-label="Semaine précédente"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"/></svg></button>
        <span class="rp-week-title">${titreSem}</span>
        <button class="rp-nav" onclick="Repas.semaine(1)" ${semaineDecalage>=0?'disabled':''} aria-label="Semaine suivante"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg></button>
      </div>
      <div class="rp-bars">${barres}</div>
      <div class="rp-bars-legend"><span><i class="ok"></i>tenu</span><span><i class="ko"></i>dépassé</span><span><i class="goal"></i>objectif</span></div>
      ${semHtml}
    </div>`;
}

/* ─────────────────────────────────────────────
   ACTIONS
   ───────────────────────────────────────────── */
let saisieTimer = null;
function onSaisie(){
  clearTimeout(saisieTimer);
  saisieTimer = setTimeout(() => {
    const txt = document.getElementById('rpTexte').value;
    apercu = txt.trim() ? estimer(txt) : [];
    renderApercu();
  }, 180);
}

function corriger(i, val){
  const it = apercu[i]; if(!it) return;
  if(val === '' || isNaN(+val)) return;
  if(!it.cle){ it.kcal = Math.round(+val); renderApercu(); return; }
  memoriser(it, +val, null);
  const txt = document.getElementById('rpTexte').value;
  apercu = estimer(txt);
  // Un aliment inconnu peut maintenant être reconnu ; sinon on force la valeur saisie.
  if(apercu[i] && apercu[i].kcal == null) apercu[i].kcal = Math.round(+val);
  renderApercu();
  window.showSync && showSync('Retenu pour la prochaine fois ✓','success');
}

function ajouter(){
  const ta = document.getElementById('rpTexte');
  const txt = ta.value.trim();
  if(!txt || !apercu.length || apercu.some(i=>i.kcal==null)) return;
  const k = cleJour(dateSel);
  const j = data.jours[k] = data.jours[k] || { repas:[], sport:[] };
  const now = new Date();
  j.repas.push({
    id: uid(), moment: momentSel || momentAuto(), texte: txt,
    heure: memeJour(dateSel, now) ? `${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}` : '',
    items: apercu.map(i => ({ label:i.label, detail:i.detail, kcal:i.kcal, p:i.p, g:i.g, l:i.l })),
  });
  persister();
  ta.value = ''; apercu = []; momentSel = null;
  ta.blur();
  render();
  if(navigator.vibrate) navigator.vibrate(10);
  window.showSync && showSync('Ajouté au journal ✓','success');
}

function reprendre(id){
  let r = null;
  Object.values(data.jours).some(j => (r = j.repas.find(x=>x.id===id)));
  if(!r) return;
  const ta = document.getElementById('rpTexte');
  ta.value = r.texte;
  apercu = r.items.map(i => ({ ...i, cle:null, n:1 }));
  renderApercu();
  ta.focus();
}

function choisirMoment(id){ momentSel = id; renderSaisie(); }
function allerA(k){ dateSel = depuisCle(k); render(); }
function semaine(delta){ semaineDecalage = Math.min(0, semaineDecalage + delta); renderBilan(); }
function changerVue(v){ vue = v; render(); document.querySelector('.app-scroll').scrollTop = 0; }

/* ─── Édition d'un repas ─── */
function trouverRepas(id){
  for(const [k,j] of Object.entries(data.jours)){ const r = j.repas.find(x=>x.id===id); if(r) return { k, j, r }; }
  return null;
}
function ouvrirEdition(id){
  const f = trouverRepas(id); if(!f) return;
  editionId = id; editionItems = f.r.items.map(i=>({...i})); editionMoment = f.r.moment;
  document.getElementById('rpEditTexte').textContent = f.r.texte;
  renderEdition();
  document.getElementById('repasEditOverlay').classList.add('open');
}
function renderEdition(){
  document.getElementById('rpEditMoments').innerHTML = MOMENTS.map(x =>
    `<button class="rp-chip${x.id===editionMoment?' on':''}" onclick="Repas.editMoment('${x.id}')">${x.court}</button>`).join('');
  document.getElementById('rpEditItems').innerHTML = editionItems.map((it,i)=>`
    <div class="rp-item">
      <div class="rp-item-body">
        <div class="rp-item-name">${esc(it.label)}</div>
        <div class="rp-item-sub">${esc(it.detail||'')}</div>
      </div>
      <label class="rp-num sm"><input type="number" inputmode="decimal" min="0" value="${Math.round(it.p)}" onchange="Repas.editVal(${i},'p',this.value)" aria-label="Protéines"><span>g prot.</span></label>
      <label class="rp-num"><input type="number" inputmode="numeric" min="0" value="${it.kcal}" onchange="Repas.editVal(${i},'kcal',this.value)" aria-label="Calories"><span>kcal</span></label>
      <button class="rp-x" aria-label="Retirer ${esc(it.label)}" onclick="Repas.editRetirer(${i})">${ICONE_X}</button>
    </div>`).join('') || '<div class="rp-empty" style="padding:14px 0">Plus aucun aliment.</div>';
  const t = editionItems.reduce((s,i)=>s+(+i.kcal||0),0);
  document.getElementById('rpEditTotal').textContent = `${fmt(t)} kcal`;
}
function editMoment(m){ editionMoment = m; renderEdition(); }
function editVal(i, champ, v){
  const it = editionItems[i]; if(!it || v==='' || isNaN(+v)) return;
  const nv = Math.max(0, +v);
  if(champ === 'kcal' && it.kcal){
    const r = nv / it.kcal; it.g = Math.round(it.g*r*10)/10; it.l = Math.round(it.l*r*10)/10;
  }
  it[champ] = champ === 'kcal' ? Math.round(nv) : Math.round(nv*10)/10;
  renderEdition();
}
function editRetirer(i){ editionItems.splice(i,1); renderEdition(); }
function enregistrerEdition(){
  const f = trouverRepas(editionId); if(!f) return fermer('repasEditOverlay');
  if(!editionItems.length){ return supprimerRepas(); }
  f.r.items = editionItems; f.r.moment = editionMoment;
  persister(); fermer('repasEditOverlay'); render();
  window.showSync && showSync('Repas modifié ✓','success');
}
function supprimerRepas(){
  const f = trouverRepas(editionId); if(!f) return;
  if(!confirm('Supprimer ce repas ?')) return;
  f.j.repas = f.j.repas.filter(x=>x.id!==editionId);
  if(!f.j.repas.length && !(f.j.sport||[]).length) delete data.jours[f.k];
  persister(); fermer('repasEditOverlay'); render();
  window.showSync && showSync('Repas supprimé','');
}
function dupliquerAujourdhui(){
  const f = trouverRepas(editionId); if(!f) return;
  const k = cleJour(new Date());
  const j = data.jours[k] = data.jours[k] || { repas:[], sport:[] };
  const now = new Date();
  j.repas.push({ ...JSON.parse(JSON.stringify(f.r)), id:uid(), moment:momentAuto(), heure:`${String(now.getHours()).padStart(2,'0')}:${String(now.getMinutes()).padStart(2,'0')}` });
  persister(); fermer('repasEditOverlay'); dateSel = new Date(); render();
  window.showSync && showSync("Ajouté à aujourd'hui ✓",'success');
}

/* ─── Activité ─── */
let sportType = 'padel', sportMin = 90;
function ouvrirSport(){ renderSportModal(); document.getElementById('repasSportOverlay').classList.add('open'); }
function renderSportModal(){
  document.getElementById('rpSportTypes').innerHTML = Object.entries(SPORTS).map(([id,s]) =>
    `<button class="rp-chip${id===sportType?' on':''}" onclick="Repas.sportChoix('type','${id}')">${s.nom}</button>`).join('');
  document.getElementById('rpSportDurees').innerHTML = [30,45,60,90,120].map(m =>
    `<button class="rp-chip${m===sportMin?' on':''}" onclick="Repas.sportChoix('min',${m})">${m >= 60 ? (m/60 === Math.floor(m/60) ? m/60 + ' h' : Math.floor(m/60) + ' h ' + (m%60)) : m + ' min'}</button>`).join('');
  document.getElementById('rpSportKcal').textContent = fmt(kcalSport(sportType, sportMin, data.profil.poids));
}
function sportChoix(champ, v){ if(champ==='type') sportType = v; else sportMin = v; renderSportModal(); }
function ajouterSport(){
  const k = cleJour(dateSel);
  const j = data.jours[k] = data.jours[k] || { repas:[], sport:[] };
  j.sport = j.sport || [];
  j.sport.push({ id:uid(), type:sportType, min:sportMin, kcal:kcalSport(sportType, sportMin, data.profil.poids) });
  persister(); fermer('repasSportOverlay'); render();
  window.showSync && showSync('Séance ajoutée ✓','success');
}
function retirerSport(id){
  const k = cleJour(dateSel), j = data.jours[k]; if(!j) return;
  j.sport = (j.sport||[]).filter(s=>s.id!==id);
  if(!j.repas.length && !j.sport.length) delete data.jours[k];
  persister(); render();
}

/* ─── Profil et objectif ─── */
let brouillon = null;
const RYTHMES = [ { kg:0, nom:'Maintien' }, { kg:0.25, nom:'−0,25 kg' }, { kg:0.5, nom:'−0,5 kg' }, { kg:0.75, nom:'−0,75 kg' } ];
function ouvrirProfil(){
  brouillon = { ...data.profil };
  ['Taille','Poids','Naissance','Objectif','Proteines'].forEach(c => {
    document.getElementById('rpP'+c).value = brouillon[c.toLowerCase().replace('proteines','proteines')];
  });
  renderProfil();
  document.getElementById('repasProfilOverlay').classList.add('open');
}
function lireProfil(){
  const v = id => document.getElementById(id).value;
  brouillon.taille = +v('rpPTaille') || brouillon.taille;
  brouillon.poids = +String(v('rpPPoids')).replace(',','.') || brouillon.poids;
  brouillon.naissance = v('rpPNaissance') || brouillon.naissance;
  brouillon.objectif = Math.round(+v('rpPObjectif')) || brouillon.objectif;
  brouillon.proteines = Math.round(+v('rpPProteines')) || brouillon.proteines;
}
function renderProfil(){
  const b = brouillon, tdee = depense(b);
  document.getElementById('rpPSexe').innerHTML = [['h','Homme'],['f','Femme']].map(([id,n]) =>
    `<button class="seg-btn${b.sexe===id?' active':''}" onclick="Repas.profilChamp('sexe','${id}')">${n}</button>`).join('');
  document.getElementById('rpPActivite').innerHTML = [[1.2,'Sédentaire'],[1.375,'Léger'],[1.55,'Actif']].map(([f,n]) =>
    `<button class="seg-btn${b.activite===f?' active':''}" onclick="Repas.profilChamp('activite',${f})">${n}</button>`).join('');
  document.getElementById('rpPRythmes').innerHTML = RYTHMES.map(r =>
    `<button class="rp-chip" onclick="Repas.profilRythme(${r.kg})">${r.nom}</button>`).join('');
  const deficit = tdee - b.objectif;
  const kg = deficit * 7 / 7700;
  document.getElementById('rpPCalcul').innerHTML = `
    <div class="rp-kv"><span>Métabolisme de base</span><b>${fmt(metabolisme(b))} kcal</b></div>
    <div class="rp-kv"><span>Dépense par jour, hors sport</span><b>${fmt(tdee)} kcal</b></div>
    <div class="rp-kv"><span>Avec ${fmt(b.objectif)} kcal</span><b>${kg > 0.02 ? '≈ −' + fmt1(kg) + ' kg / semaine' : kg < -0.02 ? '≈ +' + fmt1(-kg) + ' kg / semaine' : 'maintien'}</b></div>
    ${b.objectif < (b.sexe==='f'?1200:1500) ? '<div class="field-hint" style="color:var(--red)">Objectif très bas : difficile à tenir et risqué pour le muscle.</div>' : ''}`;
  document.getElementById('rpPPerso').textContent = Object.keys(data.perso).length
    ? `${Object.keys(data.perso).length} aliment${Object.keys(data.perso).length>1?'s':''} mémorisé${Object.keys(data.perso).length>1?'s':''} à partir de tes corrections.` : 'Aucun aliment mémorisé pour l\'instant.';
}
function profilChamp(c, v){ lireProfil(); brouillon[c] = v; renderProfil(); }
function profilRythme(kgSemaine){
  lireProfil();
  const obj = Math.round((depense(brouillon) - kgSemaine * 7700 / 7) / 10) * 10;
  brouillon.objectif = obj;
  brouillon.proteines = Math.round(brouillon.poids * 1.6 / 5) * 5;
  document.getElementById('rpPObjectif').value = obj;
  document.getElementById('rpPProteines').value = brouillon.proteines;
  renderProfil();
}
function profilMaj(){ lireProfil(); renderProfil(); }
function enregistrerProfil(){
  lireProfil();
  data.profil = { ...brouillon };
  persister(); fermer('repasProfilOverlay'); render();
  window.showSync && showSync('Objectif enregistré ✓','success');
}
function oublierPerso(){
  if(!Object.keys(data.perso).length) return;
  if(!confirm('Oublier tous les aliments mémorisés ?')) return;
  data.perso = {}; persister(); renderProfil();
}

function fermer(id){ document.getElementById(id).classList.remove('open'); }

/* ─── Cloud ─── */
function appliquerDistant(d){
  if(!d || typeof d !== 'object' || Array.isArray(d)){ console.error('repas: forme distante invalide', d); return false; }
  data = normaliser(JSON.parse(JSON.stringify(d)));
  const json = JSON.stringify(window.canon ? window.canon(data) : data);
  try { localStorage.setItem(CLE, json); } catch(e){ console.error(e); return false; }
  dernierPousse = json;
  render();
  return true;
}
function decrire(d){
  const jours = Object.keys(d && d.jours || {}).length;
  const n = Object.values(d && d.jours || {}).reduce((s,j)=>s+((j&&j.repas)||[]).length, 0);
  return `${jours} jour${jours>1?'s':''} noté${jours>1?'s':''}<br>${n} repas`;
}

// Fermeture des modales au clic extérieur
['repasEditOverlay','repasSportOverlay','repasProfilOverlay'].forEach(id => {
  const el = document.getElementById(id);
  if(el) el.addEventListener('click', e => { if(e.target.id === id) el.classList.remove('open'); });
});

window.Repas = {
  render, onSaisie, corriger, ajouter, reprendre, choisirMoment, allerA, semaine, changerVue,
  ouvrirEdition, editMoment, editVal, editRetirer, enregistrerEdition, supprimerRepas, dupliquerAujourdhui,
  ouvrirSport, sportChoix, ajouterSport, retirerSport,
  ouvrirProfil, profilChamp, profilRythme, profilMaj, enregistrerProfil, oublierPerso,
  persister, appliquerDistant, decrire, fermer,
  // pour les tests
  _estimer: estimer, _data: () => data, _cibles: () => cibles(data.profil), _depense: () => depense(data.profil),
  _fixerDate: d => { dateSel = d; },
};
})();
