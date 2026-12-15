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
  ['Pain', 'pain,tartine,tranche pain,pain blanc,pain campagne,pain tradition', 276,8.2,55,1.4, 30,'tranche'],
  ['Baguette', 'baguette', 279,8.2,56.7,1, 250,'baguette', {part:60}],
  ['Pain complet', 'pain complet,pain cereales,pain seigle', 234,8.7,41.2,1.7, 30,'tranche'],
  ['Pain de mie', 'pain mie', 279,7.1,50.4,4.4, 25,'tranche'],
  ['Pain burger', 'pain burger,bun', 283,8.2,47.2,4.9, 60,'pain'],
  ['Croissant', 'croissant', 417,6.6,46.2,22.1, 50,'croissant'],
  ['Pain au chocolat', 'pain chocolat,chocolatine', 423,7.5,45.4,22.5, 65,'pain au chocolat'],
  ['Pain aux raisins', 'pain raisin', 345,5.8,53.4,11.5, 90,'pièce'],
  ['Brioche', 'brioche', 363,8.4,52.1,13, 35,'tranche'],
  ['Biscotte', 'biscotte', 394,10,73.2,5.4, 9,'biscotte'],
  ['Céréales', 'cereale,corn flakes,special k,chocapic,cereales petit dejeuner', 402,8,73.2,7.2, 40,'bol', {bol:50}],
  ['Granola', 'granola,muesli', 433,8.9,63.4,14.3, 45,'portion', {bol:50}],
  ['Flocons d\'avoine', 'flocon avoine,avoine,porridge', 378,16.9,55.7,6.9, 40,'portion', {bol:50}],
  ['Beurre', 'beurre,beurree,beurrees,beurrer', 753,0.6,0.7,83, 10,'noisette'],
  ['Confiture', 'confiture', 248,0.3,60.5,0.5, 15,'cuillère'],
  ['Miel', 'miel', 331,0.7,82.1,0, 10,'cuillère'],
  ['Pâte à tartiner', 'nutella,pate tartiner', 549,5,57.9,32.4, 15,'cuillère'],
  ['Lait demi-écrémé', 'lait,lait demi ecreme', 47.5,3.5,5,1.6, 200,'verre'],
  ['Lait entier', 'lait entier', 63.9,3.4,4.8,3.5, 200,'verre'],
  ['Lait végétal', 'lait avoine,lait amande,lait soja,lait vegetal', 46.1,3.2,2.9,2, 200,'verre'],
  ['Café', 'cafe,expresso,espresso,cafe noir,allonge', 6.5,0.3,1.2,0.2, 100,'tasse'],
  ['Café au lait', 'cafe lait,cafe creme,latte,cappuccino,flat white', 21.5,1.4,2.3,0.8, 250,'tasse'],
  ['Thé', 'the,tisane,infusion', 0.4,0.1,0,0, 250,'tasse'],
  ['Sucre', 'sucre,morceau sucre', 399,0,99.7,0, 5,'morceau'],
  ['Jus d\'orange', 'jus orange,jus fruit,jus pomme,jus', 45.4,0.6,9.6,0.1, 200,'verre'],
  ['Smoothie', 'smoothie', 60.2,0.6,12.9,0.3, 250,'verre'],
  // Laitages
  ['Yaourt nature', 'yaourt,yogourt,yaourt nature', 50.1,3.8,4.3,1.7, 125,'pot'],
  ['Yaourt aux fruits', 'yaourt fruit,yaourt sucre', 91.2,3.3,11.7,3.1, 125,'pot'],
  ['Yaourt grec', 'yaourt grec', 103,3,3.7,8.2, 150,'pot'],
  ['Skyr', 'skyr', 74.5,9.3,3.5,2.7, 150,'pot'],
  ['Fromage blanc', 'fromage blanc,faisselle', 80,7,6.3,2.8, 100,'pot', {bol:200}],
  ['Crème dessert', 'creme dessert,danette', 136,3.5,21.5,3.5, 125,'pot'],
  // Fruits
  ['Pomme', 'pomme', 54,0.3,11.6,0.3, 150,'pomme'],
  ['Banane', 'banane', 87.6,1.1,19.7,0.5, 120,'banane'],
  ['Orange', 'orange', 42,0.8,8,0.5, 150,'orange'],
  ['Clémentine', 'clementine,mandarine', 45.5,0.8,9.2,0.5, 70,'clémentine'],
  ['Poire', 'poire', 49.7,0.3,11.4,0.5, 160,'poire'],
  ['Kiwi', 'kiwi', 60.9,0.9,11,0.6, 75,'kiwi'],
  ['Fraises', 'fraise', 35.1,0.6,6,0.5, 150,'barquette', {bol:150}],
  ['Raisin', 'raisin,grappe', 71,0.7,16.3,0.3, 125,'grappe'],
  ['Ananas', 'ananas', 51.6,0.3,11.7,0.5, 150,'portion', {tranche:80}],
  ['Mangue', 'mangue', 71.1,0.6,14.3,0.5, 200,'mangue'],
  ['Pêche', 'peche,nectarine,brugnon', 44.4,0.7,9.7,0.5, 150,'pêche'],
  ['Abricot', 'abricot', 44.1,0.8,9,0.5, 45,'abricot'],
  ['Fruits rouges', 'myrtille,framboise,fruit rouge,cerise', 47.9,1.2,5.8,0.8, 100,'portion', {bol:125}],
  ['Compote', 'compote', 107,0.3,25.8,0.2, 100,'pot'],
  ['Avocat', 'avocat', 203,1.6,0,20.6, 150,'avocat'],
  ['Dattes', 'datte', 287,1.8,64.7,0.3, 8,'datte'],
  // Oléagineux
  ['Amandes', 'amande', 615,18.8,9.5,51.3, 30,'poignée'],
  ['Noix', 'noix,noisette,noix pecan', 709,13.3,6.9,67.3, 30,'poignée'],
  ['Noix de cajou', 'cajou,noix cajou', 632,15.2,26.7,49.5, 30,'poignée'],
  ['Cacahuètes', 'cacahuete,arachide', 635,22.9,14.2,50.8, 30,'poignée'],
  ['Beurre de cacahuète', 'beurre cacahuete,beurre arachide', 643,22.2,17.3,51.4, 15,'cuillère'],
  // Œufs, viandes, poissons
  ['Œuf', 'oeuf,oeuf dur,oeuf plat,oeuf poche,oeuf brouille,oeuf coque', 140,12.8,0.1,9.8, 55,'œuf'],
  ['Omelette (œufs)', 'oeuf omelette', 194,12.9,0.1,15.7, 55,'œuf'],
  ['Omelette', 'omelette', 179,9.6,4.8,13.2, 130,'omelette'],
  ['Blanc de poulet', 'poulet,blanc poulet,escalope poulet,filet poulet,aiguillette poulet', 141,30.1,0,2, 150,'filet'],
  ['Poulet rôti', 'poulet roti,cuisse poulet,pilon', 204,28.9,0,9.9, 150,'portion'],
  ['Poulet pané', 'nugget,tender,poulet pane,cordon bleu', 250,15.6,19.4,11.6, 20,'pièce', {portion:120}],
  ['Dinde', 'dinde,escalope dinde', 124,28.5,0,1.1, 120,'escalope'],
  ['Steak haché', 'steak hache,hache,boulette', 239,23.6,0,16.1, 100,'steak'],
  ['Steak', 'steak,boeuf,bavette,rumsteck,faux filet,roti boeuf', 128,27.6,0,2, 150,'steak'],
  ['Entrecôte', 'entrecote,cote boeuf', 198,25.5,0,10.7, 200,'pièce'],
  ['Porc', 'porc,cote porc,filet mignon,roti porc,echine', 207,29.4,0.2,9.9, 150,'portion'],
  ['Jambon blanc', 'jambon,jambon blanc', 113,21,0.8,2.8, 40,'tranche'],
  ['Jambon cru', 'jambon cru,prosciutto,serrano,jambon bayonne', 239,25.9,4.3,13.2, 20,'tranche'],
  ['Lardons', 'lardon,bacon', 324,23.8,2,24.5, 50,'portion'],
  ['Saucisson', 'saucisson,rosette', 418,24.2,5.5,33.1, 30,'portion', {tranche:6}],
  ['Chorizo', 'chorizo', 425,23.5,1.2,36.1, 30,'portion', {tranche:5}],
  ['Saucisse', 'saucisse,saucisse toulouse,chipolata', 286,17.4,1.2,23.4, 100,'saucisse'],
  ['Merguez', 'merguez', 283,19.8,1.8,21.8, 60,'merguez'],
  ['Saumon', 'saumon,pave saumon', 205,23.2,0.6,12.2, 130,'pavé'],
  ['Saumon fumé', 'saumon fume', 184,22.2,0.1,10.5, 30,'tranche'],
  ['Thon', 'thon,thon naturel', 143,26.8,0,3.9, 100,'boîte'],
  ['Thon à l\'huile', 'thon huile', 206,23.3,0.8,12.2, 100,'boîte'],
  ['Poisson blanc', 'poisson,cabillaud,colin,merlu,lieu,dorade,bar,filet poisson', 114,22,0.3,2.7, 150,'filet'],
  ['Crevettes', 'crevette,gambas', 100,22.5,0.6,0.9, 100,'portion'],
  ['Sardines', 'sardine,maquereau', 224,23.3,0.1,14.5, 90,'boîte'],
  ['Poisson pané', 'poisson pane,fish stick,pane poisson', 194,11.9,13.5,10, 50,'pièce'],
  ['Surimi', 'surimi', 117,7.5,11.8,4.3, 17,'bâtonnet'],
  ['Tofu', 'tofu', 147,13.4,2.9,8.5, 100,'portion'],
  // Fromages
  ['Fromage', 'fromage', 324,21.1,0.7,26.3, 30,'portion'],
  ['Emmental', 'emmental,gruyere,comte,beaufort,cheddar,gouda,tomme', 373,27.9,0,28.8, 30,'portion'],
  ['Camembert', 'camembert,brie,coulommiers', 275,19.2,1.3,21.5, 30,'portion'],
  ['Mozzarella', 'mozzarella,burrata', 227,16.5,0.7,17.7, 125,'boule'],
  ['Chèvre', 'chevre,fromage chevre', 353,21.6,0,29.8, 30,'portion'],
  ['Feta', 'feta', 273,15.4,1.2,22.6, 30,'portion'],
  ['Parmesan', 'parmesan,grana padano', 411,31.1,1.1,31, 10,'cuillère'],
  ['Fromage râpé', 'fromage rape,rape', 386,32,0.2,28.9, 20,'poignée'],
  ['Fromage frais', 'fromage frais,st moret,philadelphia,kiri,boursin,vache qui rit', 225,6.3,3.3,20.7, 30,'portion'],
  // Féculents (cuits)
  ['Pâtes', 'pate,spaghetti,penne,tagliatelle,fusilli,coquillette,macaroni,linguine', 167,6.1,31.4,1.1, 200,'assiette', {bol:250}, 2.18],
  ['Riz', 'riz,riz blanc,riz basmati,riz thai', 155,3.2,33.2,0.7, 180,'assiette', {bol:200}, 2.26],
  ['Riz complet', 'riz complet', 187,3.9,37.6,1.8, 180,'assiette', {bol:200}, 1.87],
  ['Semoule', 'semoule,couscous graine', 164,5.8,31,0.9, 180,'assiette', {bol:200}, 2.13],
  ['Quinoa', 'quinoa', 149,4.7,27.9,1.1, 160,'assiette', {bol:180}, 2.4],
  ['Boulgour', 'boulgour,ble,ebly', 131,4.3,24.1,1, 180,'assiette', {bol:200}, 2.65],
  ['Pommes de terre', 'pomme terre,patate,pdt,pomme vapeur', 94.9,2.1,17.2,1.6, 150,'pomme de terre'],
  ['Patate douce', 'patate douce', 79.1,1.7,16.3,0.2, 150,'patate douce'],
  ['Purée', 'puree', 96.8,2.1,13,3.7, 200,'portion'],
  ['Frites', 'frite', 258,3.3,32.7,11.9, 150,'portion', {cornet:150}],
  ['Potatoes', 'potatoes,pomme sautee,pomme terre sautee', 175,3.3,25.3,5.8, 150,'portion'],
  ['Gnocchis', 'gnocchi', 178,5,34.1,2.1, 200,'assiette'],
  ['Lentilles', 'lentille', 125,10.1,16.2,0.6, 180,'portion', null, 2.62],
  ['Pois chiches', 'pois chiche', 148,8.3,17.7,3, 150,'portion'],
  ['Haricots rouges', 'haricot rouge,haricot blanc,flageolet', 116,9.6,12.3,0.6, 150,'portion'],
  ['Nouilles', 'nouille,udon,vermicelle', 140,4.8,18.8,4.3, 200,'portion', {bol:250}],
  // Plats
  ['Pizza', 'pizza', 234,10,27.4,8.9, 400,'pizza', {part:110}],
  ['Burger', 'burger,hamburger,cheeseburger,big mac', 251,13.3,29.5,8.4, 220,'burger'],
  ['Kebab', 'kebab,doner,grec,sandwich grec', 272,15,29.9,9.8, 350,'kebab'],
  ['Tacos', 'tacos', 240,10,24,12, 400,'tacos'],
  ['Sandwich jambon-beurre', 'sandwich,jambon beurre,sandwich jambon', 285,11.6,35.1,10.5, 250,'sandwich'],
  ['Sandwich poulet', 'sandwich poulet,club sandwich,sandwich thon', 263,10.4,34.9,8.5, 280,'sandwich'],
  ['Croque-monsieur', 'croque monsieur,croque', 253,10.6,26.1,11.4, 180,'croque'],
  ['Panini', 'panini', 237,14.2,25.7,8.4, 200,'panini'],
  ['Wrap', 'wrap,burrito', 222,9.6,23.6,9.2, 250,'wrap'],
  ['Sushis', 'sushi,maki,california,sashimi,california roll', 171,6.7,26.9,3.7, 30,'pièce', {portion:250, plateau:300}],
  ['Poke bowl', 'poke,poke bowl,bowl', 140,8,18,4, 400,'bowl'],
  ['Salade composée', 'salade composee,salade pate,salade riz,salade nicoise', 110,8.1,6.4,5.3, 300,'assiette', {bol:300}],
  ['Salade César', 'salade cesar,cesar', 151,8.1,4.9,10, 300,'assiette', {bol:300}],
  ['Salade verte', 'salade,salade verte,laitue,mache,roquette', 13.5,1,1.5,0.1, 50,'portion', {bol:80}],
  ['Lasagnes', 'lasagne', 134,6.3,13.5,5.7, 300,'part'],
  ['Hachis parmentier', 'hachis parmentier,parmentier', 138,6,9.4,8.2, 300,'part'],
  ['Gratin dauphinois', 'gratin,gratin dauphinois', 113,3.4,14.5,4.2, 200,'part'],
  ['Quiche', 'quiche,tarte salee,quiche lorraine', 269,8.4,21.5,16.4, 150,'part'],
  ['Tartiflette', 'tartiflette', 161,6,13.5,8.9, 350,'assiette'],
  // Repas complet : ~200 g de fromage, pommes de terre, charcuterie.
  ['Raclette', 'raclette', 208,12.5,8.7,13.4, 530,'assiette'],
  ['Pâtes bolognaise', 'bolognaise,bolo,pate bolognaise,spaghetti bolognaise', 116,5.3,13.6,4.1, 350,'assiette'],
  ['Pâtes carbonara', 'carbonara,pate carbonara', 161,5.9,14.2,8.7, 350,'assiette'],
  ['Risotto', 'risotto', 120,2.7,18.4,3.8, 300,'assiette'],
  ['Curry', 'curry,curry poulet,poulet curry,tikka masala,butter chicken,poulet tikka', 125,10.6,4.1,6.9, 300,'portion'],
  ['Chili con carne', 'chili,chili con carne', 118,7.1,13,3.4, 300,'assiette'],
  ['Soupe', 'soupe,veloute,potage,gaspacho', 39.5,1.4,4.8,1.4, 300,'bol', {bol:300}],
  ['Ramen', 'ramen,pho', 90,5,11,3, 500,'bol', {bol:500}],
  ['Pad thaï', 'pad thai,nouille sautee,wok', 140,4.8,18.8,4.3, 350,'assiette'],
  ['Couscous', 'couscous', 130,7.5,15.6,3.9, 400,'assiette'],
  ['Paella', 'paella', 148,7.9,17.1,4.9, 350,'assiette'],
  ['Blanquette', 'blanquette,boeuf bourguignon,bourguignon,pot feu,ragout', 113,15.4,3.1,4, 300,'assiette'],
  ['Bò bún', 'bo bun,bobun,bo bun boeuf,bo bun poulet', 120,7,15,3.5, 450,'bol'],
  ['Galette complète', 'galette complete,galette jambon oeuf fromage,galette sarrasin complete', 200,11,17,10, 230,'galette'],
  ['Crêpe', 'crepe,galette,pancake', 257,6.3,41.6,6.8, 60,'crêpe'],
  // Légumes
  ['Brocolis', 'brocoli,chou fleur,chou', 30,3.2,1.8,0.6, 150,'portion'],
  ['Haricots verts', 'haricot vert,haricot', 29.4,2,3,0.2, 150,'portion'],
  ['Carottes', 'carotte,carotte rapee', 33,0.4,6.2,0.2, 100,'portion'],
  ['Courgettes', 'courgette,aubergine', 15.5,0.9,1.4,0.4, 200,'portion'],
  ['Tomate', 'tomate,tomate cerise', 19.2,0.6,3.7,0.5, 120,'tomate'],
  ['Concombre', 'concombre,radis', 16.8,0.7,2.9,0.1, 150,'portion'],
  ['Épinards', 'epinard', 19.6,3.2,0.3,0.1, 150,'portion'],
  ['Champignons', 'champignon', 28.7,2.2,3,0.5, 100,'portion'],
  ['Poivron', 'poivron', 33,1.1,5.4,0.3, 150,'poivron'],
  ['Ratatouille', 'ratatouille', 57.1,1.2,5,3.2, 200,'portion'],
  ['Légumes', 'legume,poelee legume,legume vapeur,crudite', 28.7,1.7,3.7,0.3, 200,'portion'],
  ['Maïs', 'mais', 105,2.7,18.3,1.7, 100,'portion'],
  ['Petits pois', 'petit pois', 61.4,5.8,4.7,0.9, 150,'portion'],
  ['Oignon', 'oignon,echalote', 34.6,1.3,6.2,0.2, 50,'oignon'],
  // Sauces, matières grasses
  ['Huile', 'huile,huile olive,huile tournesol', 899,0.3,0,99.9, 10,'cuillère'],
  ['Vinaigrette', 'vinaigrette,sauce salade', 475,0.6,2.9,51, 15,'cuillère'],
  ['Mayonnaise', 'mayonnaise,mayo,sauce algerienne,samourai,sauce blanche,sauce burger', 692,1.3,3.4,74.5, 15,'cuillère'],
  ['Ketchup', 'ketchup,sauce barbecue,bbq', 108,1.2,23.7,0.2, 15,'cuillère'],
  ['Sauce tomate', 'sauce tomate,coulis tomate', 78.8,1.5,7.7,4.2, 100,'portion'],
  ['Crème fraîche', 'creme fraiche,creme', 285,2.3,1.4,29.9, 30,'cuillère'],
  ['Pesto', 'pesto', 370,3.9,6.6,35.4, 20,'cuillère'],
  ['Sauce soja', 'sauce soja,soja', 39.9,7.3,1.7,0.5, 10,'cuillère'],
  ['Houmous', 'houmous,hummus', 258,8.1,9,19.9, 30,'cuillère'],
  // Sucré, snacks
  ['Chocolat noir', 'chocolat noir,chocolat', 591,10.4,26.9,46.3, 10,'carré'],
  ['Chocolat au lait', 'chocolat lait', 550,7.5,58.9,30.8, 10,'carré'],
  ['Gâteau', 'gateau,cake,brownie,fondant,fondant chocolat,gateau chocolat,moelleux,moelleux chocolat', 410,5.5,51.8,19.6, 80,'part'],
  ['Cookie', 'cookie', 507,6.8,57,27.1, 25,'cookie'],
  ['Biscuits', 'biscuit,petit beurre,gateau sec,prince,bn', 433,7.8,67.8,13.8, 10,'biscuit'],
  ['Barre chocolatée', 'barre chocolatee,snickers,mars,twix,kinder bueno,bounty,kitkat', 492,5.6,61.4,24.1, 45,'barre'],
  ['Barre de céréales', 'barre cereale', 382,7.1,79.5,3.2, 25,'barre'],
  ['Barre protéinée', 'barre proteinee,barre proteine', 360,33,35,12, 55,'barre'],
  ['Whey', 'whey,proteine,shaker,shake proteine', 380,75,8,6, 30,'dose'],
  ['Chips', 'chip', 532,6,51,32.7, 30,'poignée', {sachet:45, paquet:45}],
  ['Glace', 'glace,sorbet,magnum,cornet glace', 171,2.8,25,6.5, 60,'boule'],
  ['Tarte', 'tarte,tarte pomme,tarte fruit', 205,2.9,30,7.7, 120,'part'],
  ['Viennoiserie sucrée', 'donut,beignet,chausson pomme', 404,7.3,39.4,23.7, 80,'pièce'],
  ['Madeleine', 'madeleine,financier', 441,5.6,55.3,21.6, 25,'madeleine'],
  ['Muffin', 'muffin', 444,5.6,52.5,23, 90,'muffin'],
  ['Flan pâtissier', 'flan patissier,flan parisien,flan', 211,4,33.2,6.9, 100,'part'],
  ['Tiramisu', 'tiramisu,mousse chocolat,creme brulee', 242,4.3,30.2,9.8, 100,'portion'],
  ['Bonbons', 'bonbon,haribo', 378,0.5,89.9,1.9, 30,'poignée', {sachet:100}],
  ['Pop-corn', 'pop corn,popcorn', 477,8.3,50.2,24.6, 50,'portion'],
  // Boissons
  ['Eau', 'eau,eau gazeuse,perrier', 0,0,0,0, 250,'verre'],
  ['Soda', 'soda,coca,coca cola,pepsi,fanta,sprite,orangina,oasis', 40.1,0,10,0, 330,'canette'],
  ['Soda zéro', 'coca zero,zero,light,coca light,pepsi max', 1,0,0.3,0, 330,'canette'],
  ['Ice tea', 'ice tea,the glace', 21.1,0,5.3,0, 330,'canette'],
  ['Boisson énergisante', 'red bull,monster,energy drink', 40.9,0.1,10.2,0, 250,'canette'],
  ['Bière', 'biere,pinte,blonde', 39,0.4,3.1,0, 250,'demi', {pinte:500, verre:250, bouteille:330}],
  ['Vin', 'vin,vin rouge,vin blanc,rose,champagne', 76.7,0.2,1,0.3, 125,'verre', {verre:125, bouteille:750}],
  ['Alcool fort', 'whisky,vodka,rhum,gin,tequila,pastis', 252,0,0.1,0, 40,'verre', {verre:40}],
  ['Cocktail', 'cocktail,mojito,spritz,pina colada', 121,0,7.7,2.2, 200,'verre'],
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
const NOMS_CONTENANTS = { poignee:'poignée', carre:'carré', piece:'pièce', boite:'boîte' };
const SEULS = { pinte:'Bière', demi:'Bière', canette:'Soda' };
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

/* ─────────────────────────────────────────────
   TABLE CIQUAL COMPLÈTE (ciqual.js, ~3 300 aliments)
   Utilisée quand un mot n'est pas dans la liste ci-dessus.
   La liste ci-dessus reste prioritaire : elle connaît les portions.
   ───────────────────────────────────────────── */
const DESCRIPTEURS = new Set(['cuit','cuite','cru','crue','grille','grillee','roti','rotie','poele','poelee','vapeur','frit','frite_','nature','chaud','chaude','froid','froide','bio','leger','legere','maison','fait','faite','sale','salee','frais','fraiche','entier','entiere','complet','complete','petit','petite','gros','grosse','grand','grande','surgele','surgelee','moyen','moyenne','boite','reste','restaurant','resto','midi','soir','matin']);
const CRU_SENSIBLE = /^(02(02|03)|03|04(0[1-8]))/;
let CQ = null;
function indexCiqual(){
  if(CQ) return CQ;
  const src = window.CIQUAL || [];
  const net = s => jetons(s).filter(t => !MOTS_VIDES.has(t));
  CQ = src.map(r => {
    const nom = r[0], tete = nom.split(',')[0];
    return { r, t:new Set(net(nom)), h:new Set(net(tete)), n:net(nom).length,
      moyen:/aliment moyen/.test(nom),
      cuit:/\b(cuit|cuite|cuits|cuites|grill|r[oô]ti|po[eê]l|bouilli|frit|appertis)/i.test(nom),
      cru:/\bcru(e|s|es)?\b/i.test(nom) };
  });
  return CQ;
}
function chercherCiqual(q, cru, exigerTete, strict){
  if(!q.length) return null;
  let best = null, bs = -Infinity;
  for(const e of indexCiqual()){
    if(!q.every(t => e.t.has(t))) continue;
    const tete = q.every(t => e.h.has(t));
    if(exigerTete && !tete) continue;
    if(strict && e.n - q.length > 1 && !e.moyen) continue;
    let sc = (tete ? 6 : 0) + (e.moyen ? 3 : 0) - e.n * 0.35;
    if(CRU_SENSIBLE.test(e.r[5])){
      if(cru) sc += e.cru ? 3 : -3;
      else { if(e.cru && !e.cuit) sc -= 4; if(e.cuit) sc += 1; }
    }
    if(sc > bs){ bs = sc; best = e; }
  }
  return best;
}
const PORTION_GROUPE = {
  '0101':250,'0102':300,'0103':300,'0104':150,'0105':200,'0106':100,
  '0201':150,'0202':200,'0203':180,'0204':130,'0205':30,
  '0301':180,'0302':40,'0303':30,'0304':40,'0305':60,
  '0401':130,'0402':130,'0403':40,'0404':100,'0405':130,'0406':130,'0407':100,'0408':100,'0409':50,'0410':55,
  '0501':200,'0502':125,'0503':30,'0504':20,'0601':250,'0602':250,
  '0701':10,'0702':20,'0703':25,'0704':15,'0705':60,'0706':30,'0707':40,'0708':25,'0709':100,
  '0801':70,'0802':70,'0803':100,'0901':10,'0902':10,'0903':10,'0904':5,'0905':10,
  '1001':20,'1002':20,'1003':50,'1004':2,'1005':2,'1006':5,'1007':10,'1008':100,'1009':50,'1010':30,
};
/* « Gratin de poisson et purée ou brandade aux pommes de terre ou parmentier
   de poisson, préemballé » → « Brandade aux pommes de terre » : on garde la
   partie avant la virgule et, s'il y a des « ou », la variante qui contient
   les mots tapés. */
function nomCourt(nom, q){
  let s = String(nom).replace(/\s*\([^)]*\)/g,'').split(',')[0].trim();
  const alts = s.split(/\s+ou\s+/);
  if(alts.length > 1){
    const qs = new Set(q || []);
    let best = alts[0], bn = -1;
    alts.forEach(a => { const n = jetons(a).filter(t => qs.has(t)).length; if(n > bn){ bn = n; best = a; } });
    s = best.trim();
  }
  return capitaliser(s);
}
function versAliment(e, q){
  const [nom, k,p,g,l, grp] = e.r;
  let portion = PORTION_GROUPE[grp] || 100;
  if(/^Pizza/.test(nom)) portion = 350;
  if(grp === '0603') portion = k > 150 ? 40 : k > 60 ? 125 : 250;   // alcool fort / vin / bière
  const label = nomCourt(nom, q);
  return { label, nomCiqual: nom, per100:[k,p,g,l], portion, unite:'portion', unites:{}, cru:1,
           liquide: /^(0501|0601|0602|0603)$/.test(grp), ciqual:true };
}

/* Index : pour chaque alias, sa suite de jetons (mots vides retirés). */
function indexer(entree){
  const [label, alias, k,p,g,l, portion, unite, unites, cru] = entree;
  const seqs = alias.split(',').map(a=>jetons(a).filter(t=>!MOTS_VIDES.has(t))).filter(s=>s.length);
  return { label, seqs, per100:[k,p,g,l], portion, unite, unites:unites||{}, cru:cru||1 };
}
const INDEX = ALIMENTS.map(indexer);
const LIQUIDES = new Set(['verre','tasse','canette','demi']);
const PAINS = new Set(['Pain','Baguette','Pain complet','Pain de mie','Pain burger']);
const ABREGES = new Set(['pdt','mayo','bolo','bbq','bn','grec']);
const LEGUMES = new Set(['Légumes','Brocolis','Haricots verts','Carottes','Courgettes','Tomate','Concombre','Épinards','Champignons','Poivron','Oignon','Petits pois','Maïs','Pommes de terre','Patate douce','Lentilles','Pois chiches','Haricots rouges']);
/* Retrouve, dans le texte tapé, les mots (avec accents) qui vont du jeton a au jeton b. */
function texteOrigine(brut, toks){
  if(!toks.length) return null;
  const mots = [...String(brut).matchAll(/[\p{L}\p{N}]+/gu)].map(m => ({ i:m.index, f:m.index + m[0].length, t:sing(sansAccents(m[0])) }));
  const a = mots.find(m => m.t === toks[0]);
  if(!a) return null;
  const b = mots.filter(m => m.i >= a.i && m.t === toks[toks.length-1]).pop();
  if(!b) return null;
  return String(brut).slice(a.i, b.f).replace(/\s+/g,' ').trim();
}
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
  // Anciens noms Ciqual à rallonge mémorisés tels quels : on les raccourcit.
  Object.entries(d.perso).forEach(([cle, v]) => {
    if(v && typeof v.label === 'string' && /,|\sou\s|\(/.test(v.label)) v.label = nomCourt(v.label, cle.split(' '));
  });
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
        trouves.push({ a, pos:i, len:seq.length });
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
    .replace(/c\.?\s?a\.?\s?c\b|cuilleres? a cafe/g,'cc')
    // « pizza 4 fromages » : le 4 n'est pas une quantité
    .replace(/\b(3|4|5|trois|quatre|cinq) (fromages?|epices|saisons|quarts)\b/g,' $2')
    // « omelette de 3 œufs » = 3 œufs cuits avec un peu de beurre
    .replace(/\bomelettes? (de |a |aux |avec )?(\d+|deux|trois|quatre|cinq) oeufs?\b/g,'$2 oeufs omelette');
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
    && !MOTS_VIDES.has(t) && !['cru','crue','sec','seche','cuillere'].includes(t));
  let { trouves, reste } = trouver(tok, indexPerso().concat(INDEX));
  // Rien dans la liste courante : on cherche dans la table Ciqual complète.
  const utiles = reste.filter(t => t.length >= 3 && !DESCRIPTEURS.has(t));
  // Un contenant seul : « une pinte », « une canette »
  if(!trouves.length && !utiles.length && contenant && contenant.nom && SEULS[contenant.nom]){
    const a = INDEX.find(x => x.label === SEULS[contenant.nom]);
    if(a) trouves = [{ a, pos:0 }];
  }
  if(!trouves.length && utiles.length){
    let e = chercherCiqual(utiles, cru, false);
    // Plusieurs mots sans résultat exact : on réessaie avec le premier nom.
    if(!e && utiles.length > 1) e = chercherCiqual([utiles[0]], cru, true);
    if(e) trouves = [{ a: versAliment(e, utiles), pos: 0 }];
  } else if(trouves.length && (utiles.length || trouves.length > 1) && trouves.every(x => !x.a.perso)){
    // « croque madame », « flan pâtissier » : un plat plus précis existe dans Ciqual
    // avec TOUS les mots dans son nom → il remplace l'aliment générique.
    const tous = tok.filter(t => t.length >= 3 && !DESCRIPTEURS.has(t));
    const precis = chercherCiqual(tous, cru, true, true);
    if(precis) trouves = [{ a: versAliment(precis, tous), pos: 0 }];
    else {
      // « tartine de rillettes » : le pain est connu, les rillettes viennent de Ciqual.
      const e = utiles.length ? chercherCiqual(utiles, cru, true) : null;
      if(e) trouves.push({ a: versAliment(e, utiles), pos: 99 });
    }
  }
  // Un sandwich, un burger… contient déjà son pain : on ne le compte pas deux fois.
  if(trouves.some(x => COMPLETS.has(x.a.label))) trouves = trouves.filter(x => !PAINS.has(x.a.label));
  // « Velouté de potiron », « soupe de légumes » : les légumes sont dans la soupe.
  const soupe = trouves.find(x => x.a.label === 'Soupe');
  if(soupe){
    trouves = trouves.filter(x => x === soupe || !(LEGUMES.has(x.a.label) || x.a.ciqual));
    soupe.pos = 0; soupe.len = tok.length;
  }
  const nb = n == null ? 1 : n;

  const motsTous = tok.filter(t => t.length >= 3 && !DESCRIPTEURS.has(t));
  if(!trouves.length){
    const cle = cleTexte(brut);
    return [{ label: brut.trim(), cle, n:nb, inconnu:true, mots:motsTous, texte:brut.trim(), kcal:null, p:0, g:0, l:0, detail:'' }];
  }

  // Mots qui ont servi à reconnaître un aliment : base des propositions « Pas ça ? ».
  const motsDe = (pos, len) => trouves.length > 1 && len ? tok.slice(pos, pos + len) : motsTous;
  return trouves.map(({a, pos, len}, i) => {
    let g, vals, detail;
    // « bœuf bourguignon » est rangé avec la blanquette, « muesli » avec le granola :
    // on affiche ce que Lucas a écrit plutôt qu'un autre plat.
    let nom = a.label;
    if(!a.ciqual && !a.perso && len){
      const vu = tok.slice(pos, pos + len);
      const lab = new Set(cleLabel(a.label).split(' '));
      const propre = a.label === 'Soupe' || !vu.some(t => lab.has(t));
      const txt = propre ? texteOrigine(brut, vu) : null;
      if(txt && txt.length >= 4 && !ABREGES.has(sansAccents(txt))) nom = capitaliser(txt);
    }
    if(a.unitaire){
      // Aliment personnel mémorisé par portion
      const q = i === 0 ? nb * taille : nb;
      vals = a.unitaire.map(v => v * q);
      detail = q === 1 ? '' : `× ${fmt1(q)}`;
      return { label:nom, mots:motsDe(pos, len), texte:brut.trim(), cle:a.cle, n:q, perso:true, gram:null, kcal:vals[0], p:vals[1], glu:vals[2], l:vals[3], detail };
    }
    if(i === 0 && grammes != null) g = grammes;
    else if(i === 0 && contenant){
      const parUnite = contenant.g != null ? contenant.g
        : (a.unites[contenant.nom] || (sing(sansAccents(a.unite)) === contenant.nom ? a.portion : CONTENANTS[contenant.nom]) || a.portion);
      g = nb * parUnite * taille;
    } else g = nb * a.portion * (i === 0 ? taille : 1);
    const k = (cru && a.cru > 1 && i === 0) ? a.cru : 1;
    vals = a.per100.map(v => v * g / 100 * k);
    const unite = contenant && contenant.nom && i === 0 ? (NOMS_CONTENANTS[contenant.nom] || contenant.nom) : a.unite;
    const liquide = LIQUIDES.has(a.unite) || a.liquide || (volume && i === 0);
    detail = (grammes != null && i === 0) || (contenant && contenant.g != null && i === 0)
      ? `${fmt(g)} ${liquide ? 'ml' : 'g'}`
      : `${fmt1(nb)} ${unite}${nb > 1 && !/s$/.test(unite) ? 's' : ''} · ${fmt(g)} ${liquide ? 'ml' : 'g'}`;
    if(cru && a.cru > 1 && i === 0) detail += ' cru';
    if(a.ciqual) detail += ' · Ciqual';
    const cle = a.perso ? a.cle : (trouves.length > 1 ? cleLabel(nom) : (cleTexte(brut) || cleLabel(nom)));
    return { label:nom, mots:motsDe(pos, len), texte:brut.trim(), cle, n:nb, gram:g, parGramme: grammes != null && i === 0, perso:!!a.perso,
             kcal:vals[0], p:vals[1], glu:vals[2], l:vals[3], detail };
  }).map(x => ({ label:x.label, mots:x.mots, texte:x.texte, cle:x.cle, n:x.n, grammes:x.gram, parGramme:x.parGramme,
                 perso:x.perso, kcal:x.kcal, p:x.p, g:x.glu, l:x.l, detail:x.detail }));
}

function estimer(texte){
  const items = [];
  decouper(texte).forEach(m => estimerMorceau(m).forEach(it => items.push(it)));
  return items.map(it => ({
    label: it.label, cle: it.cle, mots: it.mots || [], texte: it.texte || '', n: it.n, detail: it.detail || '',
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
        <button type="button" class="rp-item-name" onclick="Repas.ouvrirChoix(${i})" aria-label="Changer l'aliment ${esc(it.label)}"><span class="rp-item-lab">${esc(it.label)}${it.cle||it.mots&&it.mots.length?'&nbsp;'+ICONE_CHEVRON:''}</span>${it.perso?'<span class="rp-tag">mémorisé</span>':''}</button>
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
        <div><div class="rp-meal-txt">${esc((SPORTS[s.type]||{nom:s.type}).nom)}</div><div class="rp-meal-sub">${s.min} min · ajoutées à ton objectif du jour</div></div>
        <div class="rp-meal-kcal">${fmt(s.kcal)}</div>
        <button class="rp-x" aria-label="Retirer" onclick="Repas.retirerSport('${s.id}')">${ICONE_X}</button>
      </div>`).join('')}
    <button class="ghost-btn rp-add-sport" onclick="Repas.ouvrirSport()">Ajouter une séance</button>`;
}
const ICONE_CHEVRON = '<svg class="rp-chev" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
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
    lignes.push(`Journée en cours. Tu as mangé ${Math.round(t.kcal / t.budget * 100)} % de ton objectif du jour.`);
  } else if(ecart <= 50){
    titre = 'Objectif tenu'; etat = 'ok';
    lignes.push(ecart < -400 ? `Tu es ${fmt(-ecart)} kcal sous ton objectif. Un peu bas : manger trop peu fait aussi perdre du muscle.`
      : `${fmt(t.kcal)} kcal pour un objectif de ${fmt(t.budget)}.`);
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

/* ─── « Pas ça ? » : choisir un autre aliment pour une ligne ─── */
let choixIndex = -1, choixRecherche = '';
function propositions(mots){
  mots = mots.filter(t => t.length >= 2 && !MOTS_VIDES.has(t));
  if(!mots.length) return [];
  const res = [], vus = new Set();
  const pousser = (label, per100, portion, unite, source) => {
    const k = sansAccents(label);
    if(vus.has(k) || res.length >= 12) return;
    vus.add(k); res.push({ label, per100, portion, unite, source });
  };
  // 1. Liste courante (elle connaît les portions)
  INDEX.map(a => {
    let sc = 0;
    a.seqs.forEach(seq => { const n = seq.filter(t => mots.includes(t)).length; if(n === seq.length) sc = Math.max(sc, 10 + n); else if(n) sc = Math.max(sc, n); });
    jetons(a.label).forEach(t => { if(mots.includes(t)) sc = Math.max(sc, 9); });
    return { a, sc };
  }).filter(x => x.sc > 0).sort((x,y) => y.sc - x.sc).slice(0, 4)
    .forEach(({a}) => pousser(a.label, a.per100, a.portion, a.unite, 'liste'));
  // 2. Table Ciqual : tous les mots d'abord, puis au moins un
  const notes = [];
  for(const e of indexCiqual()){
    const n = mots.filter(t => e.t.has(t)).length;
    if(!n) continue;
    const tete = mots.filter(t => e.h.has(t)).length;
    const premier = jetons(e.r[0])[0] === mots[0];
    notes.push({ e, sc: n * 10 + tete * 4 + (premier ? 5 : 0) + (e.moyen ? 3 : 0) - e.n * 0.35 });
  }
  notes.sort((x,y) => y.sc - x.sc).slice(0, 20).forEach(({e}) => {
    const a = versAliment(e, mots);
    pousser(a.label, a.per100, a.portion, a.unite, 'ciqual');
  });
  return res;
}
function ouvrirChoix(i){
  const it = apercu[i]; if(!it) return;
  choixIndex = i; choixRecherche = '';
  document.getElementById('rpChoixRecherche').value = '';
  renderChoix();
  document.getElementById('repasChoixOverlay').classList.add('open');
}
function choixChercher(v){ choixRecherche = v; renderChoix(); }
function renderChoix(){
  const it = apercu[choixIndex]; if(!it) return;
  const mots = choixRecherche.trim() ? jetons(choixRecherche) : (it.mots && it.mots.length ? it.mots : jetons(it.label));
  const props = propositions(mots);
  document.getElementById('rpChoixDesc').innerHTML = `Tu as écrit « ${esc(it.texte || it.label)} ». Choisis l'aliment le plus proche, je m'en souviendrai.`;
  document.getElementById('rpChoixListe').innerHTML = props.length ? props.map((x, j) => {
    const kcal = x.per100[0] * x.portion / 100;
    const actuel = sansAccents(x.label) === sansAccents(it.label);
    return `<button type="button" class="rp-choix${actuel ? ' on' : ''}" onclick="Repas.choisirAliment(${j})">
      <span class="rp-choix-body"><span class="rp-choix-nom">${esc(x.label)}</span>
      <span class="rp-choix-sub">${fmt(x.per100[0])} kcal / 100 g · ${fmt1(x.per100[1])} g prot.</span></span>
      <span class="rp-choix-kcal">${fmt(kcal)}<small>kcal · ${fmt(x.portion)} g</small></span>
    </button>`;
  }).join('') : `<div class="rp-choix-vide">Rien trouvé. Essaie un autre mot.</div>`;
  renderChoix.props = props;
  document.getElementById('rpChoixOublier').style.display = it.perso && it.cle ? '' : 'none';
}
function choisirAliment(j){
  const it = apercu[choixIndex], x = (renderChoix.props || [])[j];
  if(!it || !x) return;
  const cle = it.cle || cleTexte(it.texte || it.label);
  if(cle){
    data.perso[cle] = {
      label: x.label, base: 'g', portion: x.portion, unite: x.unite || 'portion',
      kcal: x.per100[0], p: x.per100[1], g: x.per100[2], l: x.per100[3],
    };
    persister();
  }
  fermer('repasChoixOverlay');
  apercu = estimer(document.getElementById('rpTexte').value);
  renderApercu();
  window.showSync && showSync('Retenu pour la prochaine fois ✓','success');
}
function oublierChoix(){
  const it = apercu[choixIndex];
  if(it && it.cle && data.perso[it.cle]){ delete data.perso[it.cle]; persister(); }
  fermer('repasChoixOverlay');
  apercu = estimer(document.getElementById('rpTexte').value);
  renderApercu();
  window.showSync && showSync('Oublié ✓','success');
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
['repasEditOverlay','repasSportOverlay','repasProfilOverlay','repasChoixOverlay'].forEach(id => {
  const el = document.getElementById(id);
  if(el) el.addEventListener('click', e => { if(e.target.id === id) el.classList.remove('open'); });
});

window.Repas = {
  render, onSaisie, corriger, ajouter, ouvrirChoix, choixChercher, choisirAliment, oublierChoix, reprendre, choisirMoment, allerA, semaine, changerVue,
  ouvrirEdition, editMoment, editVal, editRetirer, enregistrerEdition, supprimerRepas, dupliquerAujourdhui,
  ouvrirSport, sportChoix, ajouterSport, retirerSport,
  ouvrirProfil, profilChamp, profilRythme, profilMaj, enregistrerProfil, oublierPerso,
  persister, appliquerDistant, decrire, fermer,
  // pour les tests
  _estimer: estimer, _data: () => data, _cibles: () => cibles(data.profil), _depense: () => depense(data.profil),
  _fixerDate: d => { dateSel = d; },
};
})();
