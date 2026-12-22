# Brief : menus

## Problème
Chaque semaine, un foyer doit décider quoi manger, puis en tirer une liste de courses. Les outils auto-hébergés existants (Mealie, Tandoor, KitchenOwl) gèrent recettes, planning et liste, mais aucun ne propose un menu selon les règles du foyer : cuisiner une fois pour deux repas, varier viandes et féculents, équilibrer plats rapides et congelables. Le menu se compose donc à la main, et la liste se recopie. (proposé) Pourquoi maintenant : la corvée revient chaque semaine et aucun existant ne la supprime.

Le cœur du projet est la proposition de menu par règles. Le livre de recettes et la liste de courses sont à son service.

## Cible
- **Principale** : un foyer de 2 personnes qui cuisine à la maison, celui de l'auteur. En première version, un seul compte partagé par le foyer.
- **Secondaire** : d'autres foyers sur la même instance, chacun avec ses comptes (après la première version).

## Besoins
- **Livre de recettes** : Quand j'ai une recette que j'aime, je veux la saisir avec ses ingrédients structurés (quantité, unité, ingrédient du référentiel commun, catégorie), son type (plat, pâtisserie, apéritif, autres), sa protéine et son féculent principaux pour un plat, ses critères (rapide, peut être congelé) et, si je veux, une photo (recette comme ingrédient), pour qu'elle serve au menu et à la liste de courses.
- **Parts ajustables** : Quand je consulte ou planifie une recette, je veux changer le nombre de parts, pour que les quantités suivent.
- **Menu proposé** : Quand je prépare la semaine, je veux désactiver les créneaux sans repas à la maison (parmi 14, midi et soir) puis recevoir un menu qui respecte les règles (plat pour 2 servi 2 fois, pas deux fois la même viande ni le même féculent, nombres minimaux de plats rapides et congelables fixés par le foyer), pour ne pas le composer à la main.
- **Menu ajusté** : Quand la proposition ne me convient pas, je veux intervertir deux créneaux, remplacer un plat depuis mon livre, vider un créneau ou changer le nombre de parts d'un repas, pour garder la main.
- **Hors menu** : Quand je prévois une pâtisserie ou un apéritif, je veux l'ajouter à la semaine sans créneau, pour que ses ingrédients soient dans la liste.
- **Liste de courses** : Quand le menu est arrêté, je veux la somme des ingrédients de la semaine (menu et hors menu), regroupée par rayon, et cocher ce que j'ai déjà, pour n'acheter que le nécessaire.
- **Courses hors connexion** : Quand je suis au magasin sans réseau, je veux consulter et cocher la liste sur mon téléphone, pour faire mes courses sans papier.
- **Apparence** : Quand j'utilise l'outil, je veux choisir un thème sombre ou clair et une couleur d'accent, sur mon appareil, pour qu'il soit à mon goût.
- **Foyer partagé** (après la première version) : Quand nous sommes plusieurs dans le foyer, je veux que chacun ait son compte et voie le même menu et la même liste.
- **Catalogue public** (après la première version) : Quand une recette me plaît, je veux la rendre publique ou reprendre celle d'un autre foyer.

Ordre : livre de recettes, menu, liste hors connexion (première version), puis foyers partagés, catalogue public. Plus tard : import de recettes (URL ou photo), envoi de la liste vers un drive de supermarché si une API existe, suggestions par IA en complément des règles.

## Non-objectifs
- Suivi de stock ou de garde-manger : on coche « en stock » chaque semaine, rien n'est mémorisé.
- Nutrition : calories, macros, équilibre nutritionnel.
- Prix et budget.
- Mode cuisine : étapes pas à pas, minuteurs.
- Social : notes, commentaires, abonnements sur le catalogue public.
- Régimes et allergies : filtres ou préférences par personne.
- Règles de structure paramétrables (plat pour 2 servi 2 fois, viande et féculent non répétés) : elles sont fixes. Seuls les nombres minimaux de plats rapides et congelables sont des préférences du foyer.
- (proposé) Conversion entre unités de nature différente (pièce, gramme, cuillère) : la liste n'additionne que des unités compatibles.

## Hypothèses risquées
| Hypothèse | Comment la vérifier |
|---|---|
| Les règles produisent un menu acceptable avec peu de retouches | Appliquer les règles à la main sur 20 recettes réelles pendant 2 semaines, compter les plats remplacés |
| Le livre contient assez de plats pour que les règles aient une solution | Lister les plats du foyer par viande et féculent avant de coder le générateur |
| Saisir 20 à 30 recettes structurées à la main est supportable | Chronométrer la saisie de 5 recettes dès que le livre fonctionne |
| Un référentiel commun d'ingrédients reste propre s'il s'enrichit à la saisie | Relever les doublons après 30 recettes |
| La somme des ingrédients donne une liste utilisable malgré les unités hétérogènes | Générer la liste d'une semaine réelle et la comparer à celle faite à la main |
| Un compte partagé suffit au foyer en première version | Vérifier que deux téléphones cochent la même liste sans se gêner |

## Critère de succès
Le foyer fait ses courses 4 semaines de suite avec la liste issue du menu proposé, sans revenir à son ancienne méthode.

## Pour la stack
- Gratuit et auto-hébergé.
- Liste de courses utilisable sur téléphone sans réseau, avec synchronisation au retour du réseau.
- Modèle à prévoir dès le départ : `User`, `Household`, visibilité privée ou publique des recettes, même si la première version n'a qu'un compte partagé.
- Génération du menu par règles, sans modèle d'IA en première version ; ne pas fermer la porte à des suggestions par IA plus tard.
