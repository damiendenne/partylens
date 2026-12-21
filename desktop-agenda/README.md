# PartyLens Agenda pour Windows

Application de bureau installable avec sa propre interface Windows : calendrier, demandes, réservations, blocages et ajouts de locations. Elle ne charge pas les pages du site. Elle se connecte à Firebase et aux API sécurisées de PartyLens pour lire et modifier les mêmes données que l’agenda en ligne. Les modifications de réservation utilisent le serveur PartyLens, qui conserve notamment les e-mails de confirmation.

La première connexion se fait avec l’adresse e-mail et le mot de passe PartyLens. Le jeton de renouvellement est chiffré par le stockage sécurisé de Windows. L’agenda se synchronise automatiquement toutes les 20 secondes.

## Créer l’installeur Windows

Depuis ce dossier, avec Node.js installé :

```powershell
npm install
npm run dist:win
```

L’installeur `.exe` est généré dans `release/`. Il ajoute PartyLens Agenda au menu Démarrer et peut créer un raccourci sur le Bureau.

Les réservations, disponibilités et demandes restent synchronisées avec le site. Une nouvelle version de l’application sera nécessaire pour modifier l’interface de bureau.
