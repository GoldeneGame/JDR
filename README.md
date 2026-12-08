# ⚔ La Taverne — table de JDR en ligne

Application de jeu de rôle (style Donjons & Dragons) hébergée sur le PC du MJ.
La table s'ouvre dans sa propre fenêtre de jeu. Les joueurs qui ont le launcher Winton cliquent sur « Rejoindre une partie »
et collent le lien du MJ : la partie s'ouvre aussi dans la fenêtre du jeu. Les autres (tablette, téléphone…) ouvrent simplement
le lien dans leur navigateur, sans rien installer.

Les outils du MJ sont dans le **bandeau du haut** : 🔗 Inviter, 🎬 Séance, 👹 Monstres, ♟ Pions, 🌫 Brouillard, 💡 Éclairage, 🎵 Musique, 💰 Butin, 🎲 Générateurs, ⚙ Partie.
Chaque bouton ouvre un panneau par-dessus la carte (re-clic, ✕ ou Échap pour le fermer). La colonne de droite garde
le journal, les fiches, l'apparence des pions et l'initiative.

## Lancer une partie

1. Double-clique sur **`LaTaverne.exe`** (ou « Héberger la partie » dans Winton). La fenêtre du jeu s'ouvre.
   (Depuis le code source : `demarrer.bat`.)
2. L'onglet **Maître du jeu** est déjà choisi et le mot de passe rempli : clique sur **Prendre place derrière l'écran**.
   Le lien Internet à envoyer aux joueurs est dans **🔗 Inviter**.
3. Les joueurs ouvrent le lien qu'on leur envoie et entrent **le nom de leur personnage**.
   - Nom nouveau : une fiche et un pion sont créés.
   - Nom existant : le joueur retrouve sa fiche (majuscules et accents ignorés).

Laisse la fenêtre du jeu ouverte pendant toute la partie. La fermer arrête le serveur (la partie est sauvegardée).
Pour rejoindre sans Winton : `LaTaverne.exe --rejoindre https://xxxx.trycloudflare.com`.
Tout est sauvegardé automatiquement dans `data/` : fiches, cartes, pions, journal.

## Jouer à distance

**Option recommandée : tunnel Cloudflare** (gratuit, sans compte, sans toucher à la box)

1. Rien à faire : au lancement, l'application utilise `cloudflared.exe` placé à côté d'elle.
   S'il manque, elle le télécharge automatiquement une seule fois (~55 Mo).
2. Un lien `https://xxxx.trycloudflare.com` s'affiche dans la fenêtre
   et dans le menu **🔗 Inviter** du bandeau du haut (avec un bouton Copier).
3. Envoie ce lien aux joueurs (Discord, SMS…). ⚠ Le lien change à chaque lancement.

**Même maison / même Wi-Fi** : utilise l'adresse « Réseau local » (ex. `http://192.168.1.147:3000`).
Windows peut demander d'autoriser Node.js dans le pare-feu : accepte pour les réseaux privés.

**Autres solutions** : Tailscale (VPN gratuit, chaque joueur l'installe) ou une redirection
du port 3000 sur ta box. Le tunnel Cloudflare reste le plus simple.

## Fonctionnalités

| | Joueur | MJ |
|---|---|---|
| Fiche de personnage (caracs, PV, CA, inventaire, sorts, notes…) | la sienne | toutes, modifiables |
| Lancer de dés : on choisit ses dés (d4 à d100), le bonus, l’avantage, puis **Lancer** ; les dés roulent à l’écran pour tous | ✔ | ✔ |
| Jets secrets (visibles du MJ seulement) | ✔ | ✔ (visibles de lui seul) |
| Chat, murmures privés | ✔ | ✔ + messages de narration |
| Carte avec grille et pions déplaçables | son pion | tous les pions |
| Pion = petit personnage à créer (peau, coiffure, barbe, tenue, couvre-chef, arme, bouclier, cape, modèles prêts) — ou emblème / portrait, avec cadre (or, feu, arcane…) | le sien | tous, y compris les monstres |
| Pions cachés (monstres en embuscade) | — | ✔ |
| Portes : s'ouvrent et se ferment d'un clic, se verrouillent ; fermées, elles arrêtent la vue et la lumière | ouvre celles à côté de son pion | ouvre, ferme, verrouille partout |
| Brouillard de guerre : zones révélées par le MJ ou explorées par les pions (les murs bloquent la vue) | ne voit que ce qui est révélé | révèle, cache, règle |
| Éclairage dynamique : nuit, torches, lanternes, sorts, feux du décor, ombres des murs, vision dans le noir | voit ce qui est éclairé, allume sa torche | règle tout |
| Initiative : ordre, tour actif, rounds | lance la sienne | gère tout |
| Cartes / scènes (images) | — | import et changement de scène |
| Battle maps : sol peint case par case (herbe, dalles, marbre, eau, lave, pont, palissade, murs…) et décor (arbres, tonneaux, coffres, portes…) | les voit en direct | crée et peint |
| Classes (12 classes : Barbare, Barde, Clerc, Druide, Ensorceleur, Guerrier, Magicien, Moine, Occultiste, Paladin, Rôdeur, Roublard) avec kit de départ et montée de niveau | la sienne | toutes |
| Monstres du bestiaire (26 : gobelins, loups, squelettes, orcs, ogres, troll, dragon…), dessinés et animés (le dragon bat des ailes, le serpent sort la langue, le spectre flotte…), ajoutés à tout moment, avec PV, CA et attaque | voit leur état (barre de vie) | ajoute, attaque |
| Dégâts et soins sur les joueurs et les monstres (nombre ou formule de dés, plusieurs cibles, moitié) | — | ✔ |
| Pions vivants : ils se balancent en permanence, respirent, clignent des yeux, leur cape ondule ; ils marchent quand on les déplace | ✔ | ✔ |
| Musique d'ambiance (taverne, voyage, forêt, feu de camp, donjon, mystère, combat, boss, victoire, deuil, orage) ou tes propres fichiers (MP3…), lancée par le MJ chez tout le monde | l'entend, règle son volume | lance, change, arrête |
| Diaporamas (slides) projetés en plein écran chez tous les joueurs | les voit | crée, projette |
| Météo animée et bruitages spatialisés | les voit, les entend | règle |
| Caméra « Suivez-moi », entrée de boss, morts animées | les voit | lance |
| Battle maps générées, rencontres clé en main, séances toutes prêtes | — | ✔ |
| Création de personnage guidée, actions en un clic depuis la fiche | ✔ | ✔ |
| Chronique de campagne écrite automatiquement | la relit | clôt les séances |

Sur les boutons de dés : clic = ajouter un dé, clic droit = en retirer un. Animation et son se coupent sous le bouton Lancer.
Raccourcis du chat : `/r 1d20+5 Attaque` (jet public), `/sr 1d20` (jet secret).
Sur la fiche, clique sur un modificateur (+2, −1…) pour lancer d20 + modificateur.
Onglet **Pion** (ou double-clic sur ton pion) : personnalise son apparence (personnage, monstre dessiné, emblème, portrait).

## Battle maps

Bouton **🖌 Éditer la carte** (au-dessus de la carte) ou menu **🎬 Séance → onglet 🗺 Cartes → Créer une battle map** : choisis la taille
(en cases) et le sol de fond, puis peins :

- **Pinceau** (taille 1, 2 ou 3 cases), **Rectangle** (glisse pour remplir une zone), **Ligne** (droite horizontale ou verticale, idéale pour les murs), **Salle** (murs sur le pourtour + sol à l'intérieur, en un seul geste), **Remplir** (toute une zone identique) ;
- **Sol** : herbe, sous-bois, terre, sable, neige, pavés, dalles, plancher, tapis, eau, eau profonde, marais, glace, lave, gouffre, mur, roche ;
- **✋ Déplacer** (outil de l'éditeur) : attrape un objet du décor pour le poser où tu veux, hors des cases.
  Molette sur l'objet : l'agrandir ou le réduire (¼ de case à 10 cases) ; Maj + molette : le tourner ; clic droit ou Suppr : le retirer.
  Une petite barre (− + ⟲ ⟳ 🗑) apparaît sous l'objet sélectionné. Les portes restent dans leur case.
  Un objet qui éclaire (brasero, cheminée…) éclaire plus loin quand on l'agrandit.
- **Décor** (plus de 120 éléments rangés par catégories, avec une recherche) : nature, camp & village, intérieur, donjon, trésors & objets,
  objets médiévaux dessinés vue de dessus (coffres, tables, lits, trône, cheminée, tonneaux, étal, enclume, forge, puits, charrette,
  autel, sarcophage, trappe, escalier, levier, cercle rituel…), marques… ;
- **clic droit** = gomme.

**Importer une battle map toute faite** (image téléchargée ou dessinée) : dans l'éditeur, « Nouvelle battle map » → **🖼 Image importée**,
ou depuis l'onglet MJ (champ « cases en largeur »). Indique combien de cases compte la grille de l'image d'un bord à l'autre :
la grille de l'application et les pions s'alignent dessus. Les boutons **− / +** de l'éditeur permettent d'ajuster ensuite,
et tu peux décocher « Afficher la grille » si l'image a déjà la sienne. Le décor et le sol se peignent aussi par-dessus.

Les joueurs voient la carte se dessiner en direct. Astuce : trace d'abord la salle en **mur** au rectangle, puis l'intérieur en **dalles**.
On peut aussi peindre par-dessus une carte importée (image), par exemple pour ajouter du décor.

## Fiche des monstres et PNJ (MJ)

Bouton **📋** dans la liste des pions, ou **📋 Fiche** dans la fenêtre Dégâts & soins (clic droit sur un pion). Tout se modifie, comme une fiche de personnage :
nom, clan, taille, couleur, caché, **PV / PV max / PV temporaires**, CA, vitesse, les six caractéristiques (modificateur calculé), attaque et dégâts (🎲 pour la lancer), capacités et notes secrètes.
- La DEX de la fiche sert à l'initiative et aux jets de sauvegarde des sorts de zone.
- Un PNJ sans PV peut en recevoir ; vider « max » les lui retire.
- **⭐ Dans mon bestiaire** enregistre le monstre modifié pour en poser d'autres.
- Les joueurs ne voient jamais la fiche, seulement l'état de santé.

## Points de vie bien visibles

- Sous chaque pion, une barre de vie épaisse. La couleur suit la santé. Une traînée claire fond après un coup, et les **PV temporaires** apparaissent en bleu hachuré.
- Le MJ lit les chiffres sur tous les pions. Les joueurs les lisent sur les personnages ; pour un monstre, ils ne voient que la barre et son état au survol (Indemne, Blessé, Gravement blessé, Agonisant).
- Un pion à un quart de ses PV ou moins palpite en rouge. Dans le groupe, la carte d'un personnage touché s'éclaire en rouge, en vert s'il est soigné.
- **🛡 PV temporaires** (fenêtre Dégâts & soins) : donne le montant indiqué. Ils absorbent les dégâts en premier et ne se cumulent pas : on garde le plus haut.

## Pions importés : tes propres PNJ et monstres (MJ)

- **Panneau Pions → Ajouter un pion** : bouton **🖼 Image…**. L'image est recadrée en carré, et le nom est pris du fichier (modifiable). Choisis le clan (🧑 PNJ ou 👹 Monstre), les PV, la CA, la taille, puis « Ajouter ».
- **Glisser-déposer** : lâche une ou plusieurs images (jusqu'à 12) directement sur la carte. Chacune devient un pion à l'endroit lâché, avec les réglages du formulaire (clan, PV, CA, taille, caché).
- **Bestiaire perso** (panneau Monstres → Créer un monstre) : **🖼 Importer une image** remplace le dessin. Chaque exemplaire posé reprend l'image ; « ✕ Retirer l'image » revient au dessin.
- Formats : PNG (transparence gardée), JPG, WEBP, GIF. Un pion caché reste invisible pour les joueurs.

## Contours des images importées (MJ)

Sur une image importée (ou une battle map), **🖌 Éditer la carte → ✏️ Contours** : trace les limites de la carte. **Les joueurs ne voient jamais les contours.**

- **⛔ Zone interdite** : les pions ne peuvent pas y entrer (pilier, mur, rivière, gouffre…). C'est l'outil pour interdire un endroit aux joueurs.
- **🟩 Limites de la salle** : les pions qui sont dedans ne peuvent pas en sortir (la pièce, le couloir, la clairière…). Trace-en plusieurs si besoin. Un pion posé en dehors de toutes les limites circule librement (seules les zones interdites l'arrêtent).
- Pour tracer : clique point par point, ou glisse pour dessiner à main levée. Pour fermer : clique le premier point, double-clique ou appuie sur Entrée. Clic droit ou Retour arrière : enlever le dernier point. Échap : abandonner.
- Pour ajuster : clique le bord d'un contour (ou son nom dans la liste), puis glisse ses points. Clic droit sur un point : l'enlever. Double-clic sur un bord : ajouter un point. **⇄** change des limites en zone interdite (et inversement), **✕** la supprime.
- Un pion de joueur qui essaie de sortir **s'arrête au bord**, avec un message. Ses pions à toi restent libres, sauf si tu coches **Bloque aussi les pions que je déplace**.

## Portes

Dans l'éditeur de battle map, pose le décor **🚪 Porte** dans l'ouverture d'un mur : elle se dessine en travers du passage
(orientée selon les murs voisins) et devient une vraie porte.
- **Clic** sur la porte : elle s'ouvre ou se ferme, avec un grincement chez tout le monde.
- **MJ** : ouvre et ferme n'importe quelle porte ; **clic droit** = verrouiller / déverrouiller (cadenas doré).
- **Joueurs** : ils ouvrent une porte **à côté de leur pion** (pas à travers la carte, ni dans le brouillard). Une porte
  verrouillée résiste : « elle est verrouillée » s'affiche au journal.
- Une porte fermée **arrête la vue et la lumière** comme un mur : derrière, le brouillard reste en place et les monstres
  restent cachés. En l'ouvrant, on découvre la pièce suivante.

## Brouillard de guerre

Menu **🌫 Brouillard** (MJ), réglé carte par carte :
- **Activer le brouillard** : la carte est recouvrue chez les joueurs. Toi, tu vois à travers (zones hachurées) ;
  « Voir comme les joueurs » montre exactement ce qu'ils voient.
- **Révéler / Cacher** avec le **pinceau** (taille 1 à 9 cases) ou le **rectangle**, puis **🖌 Peindre sur la carte** :
  clic gauche = l'outil choisi, clic droit = l'inverse, Échap pour arrêter. **Tout révéler** / **Tout recouvrir** d'un clic.
- **Exploration automatique** : en se déplaçant, les pions des joueurs révèlent ce qu'ils voient (portée réglable, 6 cases
  par défaut). Les murs et la roche bloquent la vue. De nuit (éclairage actif), la portée devient celle de leur lumière
  ou de leur vision dans le noir : sans torche, on ne voit presque rien.
- Les monstres et PNJ dans le brouillard ne sont **pas envoyés** aux joueurs (impossible de tricher) ; ils apparaissent
  dès que leur case est révélée, et les dégâts qu'ils subissent n'apparaissent pas dans le journal des joueurs.
- **Un joueur ne peut pas poser son pion dans le brouillard** : il revient à sa dernière place visible. Seul le MJ peut
  placer des pions dans une zone non révélée.

## Éclairage dynamique

Menu **💡 Éclairage** (MJ), réglé carte par carte :
- **Activer l'éclairage**, puis choisis l'ambiance (☀️ Jour, 🌅 Crépuscule, 🌙 Nuit, 🌑 Ténèbres) ou règle l'obscurité au curseur.
- **Zones d'ombre** : peins l'ombre où tu veux sur la carte (pinceau ou rectangle), même sans activer l'éclairage,
  en 4 intensités : 🌗 pénombre, 🌘 ombre, 🌑 obscurité, ⬛ **ténèbres totales**. En ténèbres totales, les joueurs ne voient
  plus rien de la zone, et les monstres qui s'y cachent ne leur sont même pas envoyés (ils réapparaissent en sortant).
  Clic droit ou 🧽 Gomme pour effacer, « Tout effacer » pour repartir de zéro. Tu vois l'ombre atténuée et hachurée ;
  « Voir l'ombre comme les joueurs » la montre telle quelle.
- **Poser une lumière** : choisis le type (bougie, torche, lanterne, feu de camp, sort de lumière, lueur arcanique, flammes infernales,
  lueur féerique, clair de lune), **＋ Poser**, puis clic sur la carte (Maj + clic pour en poser plusieurs).
  Sur la carte, glisse une lumière pour la déplacer, clic droit pour la retirer. Le rayon se change dans la liste.
- **Les murs et la roche arrêtent la lumière** : les ombres sont calculées en direct (piliers, portes, couloirs).
- **Le décor éclaire** : les feux 🔥, les bougies 🕯️, les lampes 🪔, les lanternes 🏮, les boules de cristal 🔮, les portails 🌀, les cheminées, forges, braseros, torchères et candélabres, la lave et l'acide peints sur la battle map donnent de la lumière tout seuls.
- **Pions** : onglet **Pion** → « Lumière portée » (la lumière suit le pion quand il bouge) et « Vision dans le noir »
  (le joueur voit ses alentours en pénombre, lui seul). Les joueurs peuvent allumer leur propre torche.

Les flammes vacillent, les lueurs magiques pulsent. Le MJ voit la carte en pénombre pour garder la main ;
« Voir comme les joueurs » montre exactement ce qu'ils voient. Les monstres dans le noir restent invisibles pour les joueurs.

## Combat

**Ajouter des monstres** (menu **👹 Monstres** du bandeau) : choisis un monstre du bestiaire (son dessin s'affiche), le nombre, puis **Ajouter**.
Ils arrivent numérotés (Gobelin 1, Gobelin 2…) avec leurs PV, leur CA et leur attaque. Options : lancer leur initiative
(en secret), tirer leurs PV aux dés au lieu de la moyenne, les cacher aux joueurs (embuscade).
Un pion personnalisé (menu **♟ Pions**) peut aussi recevoir des PV et une CA ; dans l'onglet **Pion**, « Monstre » lui donne l'un des 26 dessins.

**Infliger des dégâts ou soigner** : clic droit sur un pion de la carte, ou bouton **💥** (groupe, initiative, liste des pions).
- Tape un nombre (`7`) ou une formule de dés (`2d6+3`, lancée une seule fois), puis **💥 Infliger** ou **💚 Soigner** ;
  les boutons −1, −2, −5, −10, +1, +5 agissent tout de suite.
- **Plusieurs cibles** (boule de feu…) : « Ajouter une cible », le même total touche tout le monde.
  Coche « Moitié » pour un jet de sauvegarde réussi.
- Pour un joueur, les PV temporaires absorbent d'abord les dégâts ; à 0 PV il est à terre.
  Un monstre à 0 PV est hors de combat (grisé, 💀) ; « Retirer les monstres vaincus » nettoie la carte.
- 🎲 lance l'attaque d'un monstre (jet pour toucher, puis dégâts).

Les joueurs voient les chiffres de dégâts s'envoler au-dessus des pions et l'état des monstres (barre de vie),
mais pas leurs PV exacts.

**Attaquer avec un coup animé** : bouton **⚔ Attaquer** au-dessus de la carte ; un joueur peut aussi faire un clic droit sur la
cible. Le MJ attaque avec n'importe quel pion (bouton 🗡 de la liste des pions, ou « ⚔ Attaquer avec » dans la fenêtre des dégâts),
un joueur seulement avec le sien.
- Choisis la **cible**, le **coup** (hache, épée, dague, masse, lance, griffes, morsure, poing, arc, arbalète, javeline, fronde,
  trait de feu, rayon de givre, éclair, acide, flamme sacrée, trait nécrotique, projectile magique), le bonus au toucher et les dégâts.
  Les valeurs sont retenues pour chaque pion ; un monstre reprend son attaque du bestiaire.
- Le d20 roule, puis le coup part sur la carte (fente au corps à corps, flèche, boule de feu, éclair…). Il touche si le total
  atteint la CA de la cible ; les dégâts sont alors lancés et appliqués automatiquement.
- **20 naturel : réussite critique**, dés de dégâts doublés, avec une grande animation dorée. **1 naturel : échec critique**,
  le coup est raté, avec une animation rouge. Ces animations de critique accompagnent aussi tout jet de d20 sur la table.

**Sorts de zone** : bouton **✨ Sort de zone** au-dessus de la carte (le MJ depuis n'importe quel pion, un joueur depuis le sien).
Choisis un sort (boule de feu, mains brûlantes, cône de froid, éclair, vague tonnante, fracassement, tempête de grêle,
colonne de flamme, nuage toxique, souffle de dragon, soins de groupe, ou un sort personnalisé) ; forme, taille, dégâts,
sauvegarde et DD sont modifiables. **🎯 Placer la zone sur la carte** : le gabarit suit la souris (sphère et cube centrés
sur le curseur, cône et ligne partant du lanceur), les pions touchés sont cerclés de rouge ; clic pour lancer, Échap ou clic droit
pour annuler. Les dégâts sont lancés une fois, chaque cible fait son jet de sauvegarde (moitié des dégâts si réussi),
la zone s'embrase chez tout le monde et le journal récapitule qui a réussi ou raté. Les soins de groupe soignent tout le monde dans la zone.

**Clans** : chaque pion est dans l'**🛡 Équipe**, chez les **👹 Monstres** ou parmi les **🧑 PNJ**. Son étiquette prend la couleur
de son clan (vert, rouge, ocre) pour voir d'un coup d'œil qui est avec qui. Le MJ le choisit à la création du pion,
dans la liste des pions ou dans l'onglet **Pion**.

**Cacher les ennemis** : à tout moment, le bouton **👹 Ennemis** au-dessus de la carte liste les monstres ; clique sur chacun
pour le montrer ou le cacher aux joueurs (le survoler le repère sur la carte). « 🙈 Cacher » dans la fenêtre des dégâts marche aussi.

**États** (à terre, aveuglé, charmé, effrayé, agrippé, entravé, étourdi, invisible, neutralisé, paralysé, pétrifié,
empoisonné, inconscient, épuisé, concentré) : onglet **Pion** (chacun pour son pion, le MJ pour tous) ou section **⚠ États**
de la fenêtre des dégâts (plusieurs cibles d'un coup). L'icône s'affiche au-dessus du pion et dans le groupe ; survole-la pour lire l'effet.

**Jets de sauvegarde contre la mort** : un personnage tombé à 0 PV devient *inconscient* et sa fiche affiche 3 cases de succès
et 3 d'échecs, avec le bouton **🎲 Jet contre la mort** (10 ou plus = succès, 20 = se relève avec 1 PV, 1 = deux échecs).
3 succès : stabilisé ; 3 échecs : mort. Un coup reçu à 0 PV compte comme un échec (deux pour un critique). Le MJ peut corriger
les cases d'un clic ou **🩹 Stabiliser**. Dès qu'il est soigné, le personnage se relève et le compteur repart à zéro.

## Bestiaire personnalisé

Menu **👹 Monstres → Mon bestiaire → Créer un monstre** : nom, dessin (parmi les 26), FP, PV (nombre fixe ou formule `6d8+12`),
CA, DEX, attaque (`Griffes +5`), dégâts, taille, cadre, couleur, icône et notes. Il rejoint la liste des monstres (groupe
⭐ Mon bestiaire) et s'ajoute sur la carte comme les autres ; ✏ le modifie, ＋ le pose d'un clic. « ⧉ Partir du monstre sélectionné »
sert à créer une variante (gobelin d'élite, troll des glaces…).

## Butin et bourse

La fiche a une **bourse** en pp, po, pa et pc, avec le total converti en pièces d'or. Menu **💰 Butin** (MJ) : coche les personnages,
indique les pièces et l'XP, **Distribuer** : chacun reçoit sa part sur sa fiche, et ce qui ne se divise pas est signalé.

## Générateurs (MJ)

Menu **🎲 Générateurs** :
- **Noms de PNJ** par peuple, avec un métier, un caractère et un détail marquant ; **♟ Pion** le pose sur la carte en figurine adaptée à son peuple (oreilles d'elfe, barbe de nain, crocs de demi-orc…).
- **Butin** selon le niveau du groupe (poches, coffre, trésor de boss) : pièces, gemmes, objets d'art, objets magiques ;
  **💰 Partager les pièces** ouvre le panneau Butin, **📣 Annoncer** l'écrit au journal.
- **Rencontre** selon le lieu et la difficulté, calculée sur le groupe connecté (budget d'XP de D&D 5e). Tes monstres
  personnalisés en font partie. **＋ Poser sur la carte** les ajoute, avec les options du menu Monstres.
  - **Ennemis** : un seul plus costaud, un petit groupe (2 à 4) ou une horde (5 à 12). Avec un petit groupe de joueurs, les monstres choisis sont plus faibles.
  - **Joueurs / Niveau** : laisse « auto » pour compter les personnages de la partie, ou fixe-les à la main pour préparer une rencontre à l'avance.
  - Chaque monstre proposé s'affiche avec son dessin (ou son image), ses PV, sa CA et son attaque.

## Ping, règle et notes

- **Ping** : **Alt + clic** sur la carte fait une onde à ton nom chez tout le monde (« ici ! »).
- **📏 Mesurer** : glisse sur la carte pour mesurer une distance en mètres et en cases (Maj = au centre des cases) ; Échap pour arrêter.
  La règle ne s'affiche que chez toi.
- **📝 Notes** (MJ) : notes secrètes attachées à la carte affichée (texte à lire, pièges, PNJ…). Chaque étape du déroulé
  a aussi ses notes (🎬 Séance), rappelées dans 📝 Notes pendant la séance. Les joueurs ne les reçoivent jamais.

## Documents

Onglet **Docs** : le MJ crée une lettre, une carte au trésor, un portrait… (texte, image ou les deux) et choisit à qui le montrer
(tous, un ou plusieurs joueurs, ou personne pour l'instant). Le document s'ouvre en grand chez les destinataires, puis reste
rangé dans leur onglet Docs. « 👁 Montrer… » le partage ensuite avec d'autres joueurs.

## Classes

Sur la fiche, choisis une **classe** dans la liste (ou « Autre » pour une classe libre). Une carte résume son dé de vie,
ses caractéristiques principales, ses sauvegardes et ses capacités.
- **⚡ Kit de départ** : répartit 15, 14, 13, 12, 10, 8 dans les caractéristiques selon la classe, calcule PV et CA,
  remplit compétences, équipement et sorts, et habille le pion. Proposé automatiquement sur une fiche vierge.
- **⬆ Monter de niveau** : +1 niveau et PV max augmentés (moyenne du dé de vie + mod. de Constitution).
  La montée de niveau se voit chez tout le monde : colonne de lumière dorée sur le pion, bannière « NIVEAU X » et fanfare.
  Le joueur concerné voit en plus ce qu'il gagne (PV, bonus de maîtrise, amélioration de caractéristique, nouveaux sorts…).
  Ça marche aussi en changeant le niveau à la main sur la fiche.
- **Seul le MJ** peut monter un personnage de niveau ou changer son expérience (XP) : ces champs sont verrouillés pour les joueurs.

## Musique d'ambiance

Menu **🎵 Musique** (MJ) : clique sur une ambiance. Elle démarre chez tous les joueurs avec un fondu enchaîné ;
un nouveau clic l'arrête. Le curseur « Volume pour tous » règle le volume général.
Les morceaux sont composés et joués en direct par le navigateur : aucun fichier à télécharger, ils tournent en boucle sans fin.
Chaque joueur voit la piste en cours en haut de l'écran et peut y baisser ou couper le son pour lui seul.
Si le navigateur bloque le son (après un rechargement de la page), un bouton **🔊 Activer la musique** apparaît : un clic suffit.

**Tes propres musiques** (section « Mes musiques » du même panneau) : **📁 Importer des musiques…** ou glisse les fichiers
(MP3, OGG, M4A, WAV, FLAC). Par exemple la bande originale d'un jeu (Baldur's Gate 3…) ou d'un film que tu possèdes, ou des musiques libres de droits.
Ils sont rangés dans `data/musiques/`, se lancent d'un clic chez tous les joueurs et tournent en boucle. ✏ renomme, l'icône se change d'un clic, 🗑 supprime.
La musique est envoyée aux joueurs par ton PC : avec une petite connexion, préfère des MP3 de taille raisonnable.

## Ambiance : météo et bruitages (MJ)

Menu **🌦 Ambiance** : réglages propres à la carte affichée, vus et entendus par tous.

- **Météo animée** sur la carte : pluie, orage (éclairs et tonnerre), neige, blizzard, brouillard, braises, cendres, feuilles mortes. Règle l'**intensité** et le **vent** ; le bruit de la météo s'ajoute tout seul (on peut le couper).
- **Bruitages en couches** : feu de cheminée, foule de taverne, vent, pluie, gouttes, rivière, oiseaux, grillons, vagues, forge. Ils se mélangent à la musique.
- **📍 Placer** un bruitage sur la carte : chaque joueur l'entend plus ou moins fort selon la distance de son pion, et à gauche ou à droite. Glisse son repère pour le déplacer, clic droit pour le retirer, **🌐** pour qu'on l'entende partout.

## Mise en scène (MJ)

- **🎥 Suivez-moi** (au-dessus de la carte) : la vue des joueurs suit la tienne (déplacement et zoom). Clic droit sur le bouton : leur montrer ta vue une seule fois.
- **👑 Entrée de boss** (fenêtre **Dégâts & soins** d'un monstre) : le monstre est révélé, son nom s'affiche en grand avec un titre (« Fléau des Royaumes »…), l'écran tremble et la musique de boss démarre. Il garde ensuite une couronne et une aura.
- **Morts animées** : un monstre vaincu s'effondre selon sa nature (un squelette se disloque, un spectre se dissipe, un élémentaire de feu s'éteint en braises, un golem se fend…).

## Battle maps générées

Menu **🎬 Séance → onglet 🗺 Cartes → 🎲 Générer une battle map** : choisis le lieu (donjon, crypte, caverne, forêt, taverne, ruines) et la taille, regarde l'aperçu, **🎲 Une autre** jusqu'à ce qu'elle te plaise, puis **Créer et afficher**. Murs, portes, sol, décor, lumières, bruitages et météo sont posés ; la cachette des monstres (★) est notée dans 📝 Notes. Tout reste modifiable avec 🖌 Éditer la carte.

## Rencontres clé en main

Menu **🎲 Générateurs → Rencontre → 🎯 Clé en main**, puis clique la cachette sur la carte : les monstres y sont posés **cachés**, chacun sur sa case ; une note tactique (déclencheur, tactique, moral, butin) s'ajoute aux **📝 Notes** de la carte ; le butin et l'XP sont prêts dans **💰 Butin**. Il ne reste qu'à les révéler au bon moment.

## Séances toutes prêtes

Menu **🎬 Séance → Déroulé → 📦 Séances toutes prêtes** : trois aventures complètes à installer d'un clic (« Une nuit au Sanglier Rieur », « La crypte oubliée », « Embuscade sur la route ») avec leurs slides, leurs notes de MJ, leurs musiques et leurs cartes générées. Une rencontre prévue sur une carte est proposée dans 📝 Notes : un clic la pose (cachée).

## Création de personnage guidée

Sur une fiche vierge, **🧙 Créer mon personnage** : peuple, classe, historique et alignement, caractéristiques (valeurs standard ou dés lancés devant tout le monde), puis la fiche se remplit toute seule (PV, CA, vitesse, compétences, équipement, sorts, pièces d'or). Le pion est habillé selon la classe et le peuple, avec la vision dans le noir si elle en a.

## Actions en un clic

Sur la fiche, **⚔ Actions** : les armes de l'inventaire (« Épée longue », « Arc court (1d6) »…) et les sorts connus (Trait de feu, Projectile magique, Flamme sacrée…) deviennent des boutons. Un clic, puis clique la cible sur la carte : jet pour toucher, dégâts et animation, sans rien recopier (Échap pour annuler). Les sorts de zone ouvrent le gabarit ; les soins lancent leurs dés.

## Chronique de campagne

Onglet **Chronique** : la séance s'écrit toute seule (lieux traversés, récit, combats, ennemis vaincus, coups critiques, maladresses, héros tombés, butin, niveaux, documents, boss). À la fin, le MJ clique **📖 Clore la séance** (avec un résumé s'il le veut) : elle devient un chapitre que tout le monde peut relire.

## Configuration (`config.json`)

Créé automatiquement à côté de l'exe au premier lancement :

```json
{ "port": 3000, "motDePasseMJ": "dragon", "tunnelCloudflare": true, "ouvrirNavigateur": true, "fenetreDeJeu": true }
```

Avec `"fenetreDeJeu": false`, l'ancien fonctionnement revient : la fenêtre noire affiche les adresses et le mot de passe,
et la table s'ouvre dans le navigateur. La fenêtre de jeu (`fenetre/`, en Rust) utilise WebView2, fourni avec Windows 10 et 11 ;
s'il manque, l'application se rabat toute seule sur le navigateur. Les réglages de l'interface (options, musique…)
sont gardés dans `%LOCALAPPDATA%\LaTaverne`. Construire l'exe (`npm run build`) demande Rust (`cargo`).

Change le mot de passe du MJ avant de partager le lien sur Internet. Relance l'application après une modification.

## Taille et placement des pions

- **Taille d'un pion** (onglet Pion, MJ) : curseur de 0,25 à 6 cases, valeur exacte, ou tailles toutes faites
  (Minuscule, Petit, Moyen, Grand, Très grand, Gigantesque). Sur la carte : **Shift + molette** sur un pion pour l'ajuster finement.
- **Taille des pions sur cette carte** (🎬 Séance → Cartes → Grille) : grossit ou réduit tous les pions de la carte active
  (25 à 400 %), pour qu'ils collent aux cases dessinées sur ton image. Chaque carte garde son réglage.
- **Déplacement libre** : pions et personnages se posent exactement où tu les lâches, sans case par case.
- **Déplacer sa vue** : attrape la carte au clic gauche (sur une zone vide) et fais-la glisser quand elle est zoomée.
  Seule ta vue bouge, pas celle des autres joueurs ; les pions suivent la carte.
- **Distance en mètres** : pendant qu'on déplace un pion, un trait pointillé relie son point de départ et affiche la distance parcourue
  (à vol d'oiseau). Pour un personnage, elle est comparée à sa vitesse et passe en rouge au-delà. L'échelle se règle
  dans 🎬 Séance → Cartes → Grille (**1 case = 1,5 m** par défaut).
- **Rayon de vue** (MJ, onglet **Pion**) : distance en mètres jusqu'où un pion voit. Un pion de joueur révèle le brouillard
  dans ce rayon en se déplaçant ; vide = portée de vue de la carte. De nuit, la vue reste limitée par la lumière,
  sans dépasser ce rayon. Le rayon s'affiche en cercle bleu pendant le déplacement du pion.

## Séance : slides et cartes à la suite

Menu **🎬 Séance** (MJ), deux onglets :

- **🗺 Cartes & battle maps** : importer une carte, créer une battle map, afficher une carte, régler la grille.
  Le bouton **＋ Déroulé** d'une carte l'ajoute à la séance.
- **📜 Déroulé** : l'ordre de ta séance. Mélange des **slides** (**＋ Slide** : titre, texte d'ambiance, thème, image)
  et des **cartes** (menu **＋ Carte…**), par exemple : slide d'intro → battle map de l'embuscade → slide « après le combat ».
  Chaque étape a une **transition** (fondu, fondu au noir, coupure nette) et peut lancer une **musique** ou couper le son.
  Les étapes s'affichent en **mosaïque** (▦) ou en liste (☰) : **glisse-les** pour changer l'ordre, double-clic pour lancer.
  Chaque étape peut porter un **sigle** (⚔ combat, 💬 dialogue, 💀 boss… ou quelques lettres comme A1) pour t'y retrouver.

**▶ Lancer** démarre le déroulé chez tous les joueurs ; le MJ avance avec les flèches du clavier (ou Page suiv. / Page préc.)
ou les boutons. Sur une slide, elle s'affiche en grand ; sur une carte, la présentation s'efface et la carte apparaît sur la table,
avec en bas une petite barre pour passer à l'étape suivante. Pendant une slide, le MJ garde aussi un 🎵 pour changer de musique,
la couper ou régler le volume de tout le monde.

## Déplacer ou copier l'application

Le dossier `dist` se suffit à lui-même : `LaTaverne.exe` (+ `cloudflared.exe`). Copie-le où tu veux.
Les données (`data/`) et `config.json` sont créés à côté de l'exe. Pour garder ta partie,
copie aussi le dossier `data/`.

Si Windows affiche « Windows a protégé votre ordinateur » au premier lancement :
clique sur **Informations complémentaires**, puis **Exécuter quand même**.
L'avertissement apparaît parce que l'exe n'est pas signé.

## Reconstruire l'exe (développeur)

`npm install`, puis `npm run build` : le résultat est dans `dist/LaTaverne.exe`.

## Repartir à zéro

Arrête le serveur, puis supprime le dossier `data/`.
