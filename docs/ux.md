# Expérience : menus

## Contexte d'usage
- **Préparer le menu** : le week-end, à deux devant un écran. Téléphone et ordinateur à égalité.
- **Cocher le stock** : devant les placards, téléphone en main.
- **Faire les courses** : au magasin, d'une main, à bout de bras, parfois sans réseau.
- **Saisir une recette** : seul, plutôt sur ordinateur.

## Principes d'interaction
1. **La semaine se juge d'un regard.** Le menu arrive entier, jamais plat par plat. Un bandeau en tête dit si les règles sont tenues.
2. **Les règles conseillent, elles ne bloquent pas.** Toute retouche est permise ; une règle enfreinte est nommée (« poulet deux fois : lundi, mercredi »), jamais interdite.
3. **Un geste, un bouton.** Tout glissé (échanger deux créneaux, garder ou passer un candidat) a un bouton équivalent, utilisable au clavier.
4. **L'image d'abord.** Tout plat et tout ingrédient montrent une vignette : leur photo si elle existe, sinon le pictogramme de leur type ou de leur catégorie. Aucune photo n'est obligatoire.
5. **Jamais d'écran sans issue.** Chaque état vide ou terminé dit ce qui s'est passé et offre l'action suivante.
6. **Le réseau ne change rien au geste.** Hors connexion, la liste se coche pareil ; seul un bandeau le signale.

États communs. Attente : le contenu précédent reste affiché, le bouton actif indique l'opération en cours. Erreur : message en `danger` sous l'action, avec « Réessayer ».

## Parcours

### Livre de recettes
Livre → `RecipeForm` : nom, type, cases « rapide » et « peut être congelé », parts, photo facultative, ingrédients ; pour un plat, protéine et féculent principaux, dans deux listes courtes. Chaque ligne s'auto-complète sur le référentiel ; un ingrédient absent se crée dans la ligne (catégorie, rayon, photo facultative). **Moment de vérité** : la première recette enregistrée apparaît dans le livre avec sa vignette.

### Parts ajustables
Sur `RecipeDetail` et dans le panneau d'un créneau : boutons − et +, les quantités suivent aussitôt.

### Menu proposé
`MenuWeek` vide → régler les préférences du foyer (minimum de plats rapides et congelables), désactiver les créneaux sans repas à la maison → « Proposer un menu » → semaine remplie. **Moment de vérité** : le menu apparaît, bandeau « Règles respectées ».

### Menu ajusté
Chaque action porte sur un seul créneau ; l'autre repas du même plat ne bouge pas.
- **Intervertir** : glisser un créneau par sa poignée sur un autre ; les deux repas s'échangent. Sur un créneau vide, le repas s'y déplace. Dépôt impossible sur un créneau désactivé.
- **Remplacer** : `ReplaceMeal`, candidats un par un, conformes d'abord. Glisser à droite ou « Garder », à gauche ou « Suivant ». « Choisir dans le livre » ouvre la recherche.
- **Vider**, **changer les parts** : depuis le panneau du créneau.

### Hors menu
« + Ajouter » ouvre le livre filtré sur pâtisserie, apéritif, autres ; la recette s'affiche en pastille avec ses parts.

### Liste de courses
`ShoppingList`, étape « J'ai déjà » : articles par rayon, avec les recettes d'où ils viennent ; cocher sort l'article de la liste. « Aller au magasin » passe à l'étape suivante. **Moment de vérité** : la liste correspond à ce qu'on aurait écrit à la main.

### Apparence
Voir l'écran `Settings`.

### Courses hors connexion
Étape « Au magasin » : cocher « pris » barre l'article et le descend en bas de son rayon. Sans réseau, les coches sont gardées et envoyées au retour du réseau.

## Écrans

### MenuWeek — maquette : maquettes/menu.html
Téléphone : liste par jour, midi et soir. Ordinateur : grille 7 jours × 2 repas, actions visibles dans chaque case. Un créneau montre vignette, nom, viande, féculent, critères, parts, et le repère « 1/2 » ou « 2/2 » qui relie les deux repas d'un plat. Panneau du créneau : parts, remplacer, échanger, vider, voir la recette. États : avant proposition (avec les préférences du foyer), proposé, glissé en cours, panneau ouvert, règle non tenue.

### ReplaceMeal — maquette : maquettes/remplacer.html
Une carte à la fois : photo, nom, critères, et la raison (règles respectées ou enfreintes). Compteur « Candidat 1 sur 9 ». Ordinateur : deux gros boutons, flèches du clavier. États : conforme, glissé en cours, hors règles (« Garder quand même »), pile épuisée, choix dans le livre.

### ShoppingList — maquette : maquettes/courses.html
Deux étapes en onglets. Ligne : case de 26 px, vignette, nom, quantité. États : à la maison, au magasin, sans réseau, terminé, pas de menu.

### Settings — sans maquette
Thème (système, sombre, clair) et accent (six pastilles). Le choix s'applique aussitôt et reste sur l'appareil.

### RecipeBook, RecipeDetail, RecipeForm — sans maquette
Livre : liste avec vignettes, recherche, filtre par type ; vide : « Ajoutez votre première recette ». Détail : photo, parts, ingrédients, texte.

## Ton et accessibilité
- Vouvoiement, phrases courtes, à l'impératif. Ni humour ni point d'exclamation. Une erreur dit ce qui a échoué et quoi faire.
- Contraste : 4,5:1 pour le texte, 3:1 pour les contours de champs et de boutons, dans les deux thèmes.
- Cibles tactiles de 44 px au moins. Tout est faisable au clavier, focus visible.
- Aucune information portée par la couleur seule : une règle enfreinte est écrite, un article pris est barré.

## Direction visuelle
**Ardoise** — maquette : maquettes/direction-ardoise.html. Dense, nette, un seul accent vert. Deux thèmes aux formes identiques.

| Token | Sombre | Clair | Rôle |
|---|---|---|---|
| `surface` | `#161A1D` | `#F4F6F5` | Fond de page |
| `surface-raised` | `#20262B` | `#FFFFFF` | Créneaux, cartes, panneaux |
| `ink` | `#F2F4F3` | `#161A1D` | Texte principal |
| `muted` | `#A3ADB3` | `#55606A` | Texte secondaire |
| `border` | `#333C43` | `#D9DFE2` | Contours discrets |
| `border-strong` | `#7C8890` | `#6B7780` | Contours de boutons et de champs |
| `brand` | accent | accent | Action principale |
| `brand-ink` | `#161A1D` | `#FFFFFF` | Texte sur `brand` |
| `brand-text` | accent | accent | Repères, liens |
| `success` / `success-surface` | `#8FE0A0` / `#1D2E24` | `#1F6B35` / `#E1F2E5` | Règles respectées |
| `warning` / `warning-surface` | `#FFC857` / `#33290F` | `#7A4E00` / `#FBE9C2` | Règle non tenue |
| `danger` | `#FF8A7A` | `#B3261E` | Erreurs |

Accent au choix parmi six, par appareil. Il remplace `brand` et `brand-text` ; `brand-ink` et les couleurs de sens ne changent pas. Chaque valeur tient 5,6:1 au moins.

| Accent | Sombre | Clair |
|---|---|---|
| `green` (défaut) | `#C8F560` | `#3F6B00` |
| `blue` | `#7CC4FF` | `#1257B8` |
| `violet` | `#C3A6FF` | `#6B3FD4` |
| `pink` | `#FF9EC7` | `#B4236B` |
| `orange` | `#FFB067` | `#A84300` |
| `teal` | `#5EE0D0` | `#00695F` |

- Police : `system-ui`. Titre d'écran 700 20 px, nom de plat 600 14 px, texte 14 px, étiquette 600 11 px en capitales.
- Rayons : 4 px (créneaux, boutons, champs), 3 px (vignettes).
- Densité : marge d'écran 12 px, 8 px entre blocs, 4 px entre créneaux, créneau de 52 px au moins, vignette de 40 px.
