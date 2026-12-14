# PartyLens · Bilan du 14 décembre 2026

Les corrections sont dans le projet local, à partir de `c9998d4`. Aucun changement n’a été publié sur Vercel ou Firebase pendant cette vérification. Les essais n’ont généré ni commande réelle, ni envoi de mail, ni suppression de données clients.

## Ce qui reste à confirmer avant publication

1. **Confidentialité des galeries.** Les règles locales autorisent encore la lecture publique des événements et de leurs sous-collections. Le mot de passe de la galerie agit dans l’interface. Il ne garantit pas la confidentialité des données. Distinguer les contenus destinés aux invités des données privées, contrôler l’accès côté serveur et vérifier les informations de livraison éventuellement présentes dans les anciens événements. Aucun transfert des anciennes données n’a été effectué.
2. **Conservation des soirées.** Dans `functions/index.js`, le nettoyage se base sur la date de création. Une soirée préparée plus de 30 jours à l’avance pourrait disparaître avant la fête si cette fonction est active. Le nettoyage ne couvre pas tous les fichiers et sous-collections. Confirmer la règle de conservation voulue et les sauvegardes avant de modifier cette suppression automatique. Elle n’a pas été exécutée.
3. **Firebase et paiements.** Valider les règles Firestore et Storage avec l’émulateur et des rôles distincts. La version locale de Java n’a pas permis ce contrôle. Vérifier ensuite Google, App Check, les miniatures du catalogue avec un compte habilité, puis un paiement, un échec et un remboursement Stripe en mode test. Vérifier la réception des mails OVH dans une boîte de test.
4. **Appareils réels.** Vérifier sur iPhone et iPad sous Safari la permission caméra, la rotation, les fonds virtuels, le plein écran, la prise et la reprise de l’envoi après une coupure réseau. Les essais Chrome avec caméra simulée ne mesurent ni la fluidité du détourage ni la mémoire disponible sur iPad.

## Résultats des contrôles

| Contrôle | Résultat et portée |
| --- | --- |
| Compilation du projet | `npm.cmd run build` réussi |
| Analyse statique | 123 fichiers, 0 erreur, 18 avertissements concernant les balises `img` |
| Tests automatisés du projet | 14 réussis, dont 8 tests ajoutés |
| Pages locales | 30 routes × 2 dimensions × 2 thèmes, soit 120 affichages. Aucun débordement horizontal du document, aucune erreur JavaScript remontée et aucune anomalie détectée sur les 9 règles d’accessibilité examinées |
| Photobooth | 12 formats de 320 × 568 à 1440 × 900, portrait et paysage, 2 thèmes, panneau fermé et 3 onglets. Les 96 contrôles de disposition passent |
| Console | 10 onglets × 3 largeurs × 2 thèmes, soit 60 contrôles réussis |
| Catalogue de cadres | Les 4 affichages sur mobile et ordinateur passent. Échec de chargement simulé, nouvel essai, catégorie, sélection et retour vérifiés |

La première inspection du site en ligne a été faite en lecture seule. Les écrans privés redirigeaient vers la connexion sans compte. Les contrôles après correction ont été réalisés sur une copie locale dans Chrome avec des comptes, des services distants et des événements simulés. Les deux tailles principales étaient 390 × 844 et 1440 × 960.

Les contrôles d’accessibilité portent sur le contraste, les noms de boutons, liens, listes et champs, les textes alternatifs, les éléments interactifs imbriqués et deux contrôles ARIA. Ils complètent la relecture des captures. L’analyse statique et la revue manuelle ciblée ne constituent pas une certification d’accessibilité ou une relecture manuelle exhaustive de chaque ligne. Les 28 routes API n’ont pas toutes été exercées de bout en bout.

## Changements réalisés

- **Photobooth.** Un seul bouton « Effets » ouvre les onglets Fonds, Cadres et Filtres. Les commandes restent accessibles avec le déclencheur centré, des cibles tactiles d’au moins 44 px et un panneau défilant. Le refus de caméra propose un nouvel essai. La caméra s’arrête au départ de la page. Les photos en attente d’envoi sont conservées dans IndexedDB sur l’appareil avec une protection contre les doublons. Une connexion reste nécessaire pour ouvrir la soirée.
- **Thèmes et navigation.** Contrastes des formulaires, libellés, cartes, boutons et champs préremplis, focus clavier et taille du logo revus. Le thème suit l’appareil tant qu’aucun choix manuel n’a été fait. Le choix est synchronisé entre onglets. Les éléments flottants gênants sont masqués dans les écrans de commande. Les liens de contact et le retour depuis les avis ont été revus.
- **Comptes.** Retour à la destination après connexion, essai gratuit, inscription par rôle, rattachement au DJ et saisie d’adresse corrigés. Un compte sans forfait affiche « Aucun forfait ». Un code de soirée seul donne accès au parcours invité. La régie vérifie le propriétaire ou le collaborateur. Les règles locales limitent la création de comptes et de soirées par les sessions anonymes.
- **Commandes et console.** Total incluant les clés USB, lien vers les CGV et confirmation après paiement corrigés. Les nouvelles informations de livraison sont rattachées à la commande privée. Les totaux de la console portent sur les commandes en euros enregistrées comme payées. Ils n’incluent pas les locations et les paiements absents de ces commandes. Les titres, onglets et listes de la console ont été ajustés.
- **Agenda et location.** Date valide, disponibilité en cours de chargement, conflits de réservation, annulation et libération de la bonne date contrôlés. Les paiements en attente sont visibles en lecture seule. Les notifications Stripe tardives et répétées sont traitées avec des protections contre les doublons. L’annulation et le remboursement sont distingués.
- **Événements et services.** Les événements introuvables sont signalés avant l’ouverture de la caméra. Galerie, vidéos, livre d’or et erreurs de connexion musicale revus. Les miniatures du catalogue passent par le SDK Firebase avec un nouvel essai en cas d’échec. La configuration du relais mail OVH évite de mélanger les identifiants de deux comptes.

## Les 30 routes examinées

| Zone | Routes |
| --- | --- |
| Accueil et informations | `/`, `/avis`, `/contact`, `/boutique` (redirection), `/legal`, `/mentions-legales`, `/cgu`, `/cgv` |
| Accès et location | `/login`, `/register`, `/location-photobooth` |
| Espace personnel | `/admin`, `/admin/dashboard` (redirection), `/admin/profil`, `/admin/plan-selection`, `/admin/integrations`, `/admin/join`, `/admin/catalogue-cadres` |
| Régie | `/admin/[eventId]/dashboard`, `/admin/[eventId]/galerie`, `/admin/[eventId]/live` |
| Invités et photobooth | `/event/[eventId]`, `/event/[eventId]/gallery`, `/event/[eventId]/guestbook`, `/photobooth/[eventId]` |
| Réservations | `/agenda`, `/admin/photobooth` |
| Super admin | `/super-admin`, `/super-admin/clients/[clientId]`, `/super-admin/email` |

## Reproduire les tests du projet

```powershell
node --test tests/photobooth-contract.test.mjs tests/site-audit.test.mjs
node node_modules/eslint/bin/eslint.js src functions/index.js firebaseConfig.js next.config.mjs tests
npm.cmd run build
```

Les captures locales du photobooth sont dans `output/audit-partylens-2026-12-14`. Les scripts de simulation et les mesures de cette session restent dans `tmp/partylens-audit`. Ils ne font pas partie des 14 tests du projet.
