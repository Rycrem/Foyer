# Foyer — guide d'installation complet

Foyer est ton application maison : un tableau de bord installable sur téléphone et ordinateur
qui réunit la litière connectée, les thermomètres / déshumidificateurs Tuya, l'ampoule Tapo,
les caméras et l'alarme Blink, et tout ce que tu ajouteras ensuite.

Ce guide part d'un NAS UGREEN vide et va jusqu'à l'application installée sur ton téléphone,
accessible partout par un simple lien `https://…`, **sans rien installer ni configurer sur le téléphone**.

**Tout peut se faire à distance**, sans être chez toi ni connecté au Wi-Fi de la maison :
les fichiers passent par UGREENlink, et Foyer contient un assistant qui crée le compte
Home Assistant et ajoute les marques à ta place.

Durée : environ 1 h 30 la première fois.

<p align="center">
  <img src="docs/images/accueil.png" alt="Accueil de Foyer sur ordinateur : résumé de la maison, chauffage, pièces" width="100%">
</p>

<table>
  <tr>
    <td align="center"><img src="docs/images/mobile-accueil.png" alt="Accueil sur téléphone" width="190"><br><sub>Accueil</sub></td>
    <td align="center"><img src="docs/images/mobile-appareils.png" alt="Appareils sur téléphone" width="190"><br><sub>Appareils</sub></td>
    <td align="center"><img src="docs/images/mobile-routines.png" alt="Routines sur téléphone" width="190"><br><sub>Routines</sub></td>
    <td align="center"><img src="docs/images/mobile-cameras.png" alt="Caméras sur téléphone" width="190"><br><sub>Caméras</sub></td>
  </tr>
</table>

<sub>Captures prises avec la simulation intégrée à Foyer (appareils et caméras fictifs), en thème clair sur ordinateur et sombre sur téléphone.</sub>

---

## Sommaire

1. [Comment ça fonctionne](#1-comment-ça-fonctionne)
2. [Ce qu'il te faut](#2-ce-quil-te-faut)
3. [Copier les fichiers sur le NAS](#3-copier-les-fichiers-sur-le-nas)
4. [Créer l'accès extérieur HTTPS](#4-créer-laccès-extérieur-https)
   - [Option A : Cloudflare Tunnel (recommandée, compatible à distance)](#option-a--cloudflare-tunnel-recommandée)
   - [Option B : Nginx Proxy Manager + DuckDNS (gratuite, sur place)](#option-b--nginx-proxy-manager--duckdns-gratuite)
5. [Lancer les conteneurs](#5-lancer-les-conteneurs)
6. [Relier Home Assistant depuis Foyer](#6-relier-home-assistant-depuis-foyer)
7. [Ajouter tes appareils](#7-ajouter-tes-appareils)
8. [Installer l'application sur le téléphone](#8-installer-lapplication-sur-le-téléphone)
9. [Construire ton tableau de bord](#9-construire-ton-tableau-de-bord)
10. [Caméras, Blink et notifications](#10-caméras-blink-et-notifications)
11. [Mises à jour et sauvegardes](#11-mises-à-jour-et-sauvegardes)
12. [Sécurité : la liste à vérifier](#12-sécurité--la-liste-à-vérifier)
13. [Dépannage](#13-dépannage)
14. [Annexes](#14-annexes)

---

## 1. Comment ça fonctionne

<p align="center">
  <img src="docs/images/architecture.svg" alt="Schéma : le téléphone passe par Cloudflare Tunnel ou Nginx Proxy Manager pour atteindre Foyer sur le NAS, qui pilote Home Assistant et go2rtc" width="760">
</p>

- **Home Assistant** parle à toutes les marques. Tu n'as pas besoin d'ouvrir son interface : Foyer le pilote.
- **Foyer** est l'interface de tous les jours : pièces, noms, groupes, routines, caméras, ajout de marques.
- **Seul Foyer est visible depuis Internet**, derrière ton mot de passe. Home Assistant
  et les caméras ne sortent jamais du réseau de la maison.

---

## 2. Ce qu'il te faut

| Élément | Détail |
|---|---|
| NAS UGREEN | Avec UGOS Pro et l'application **Docker** (Centre d'applications) |
| Accès au NAS | Sur place, ou **à distance par UGREENlink** (voir ci-dessous) |
| Accès extérieur | **Option A** : un nom de domaine (environ 10 € par an) et un compte Cloudflare gratuit · **Option B** : rien à acheter, mais il faut régler la box (sur place) |
| Comptes des appareils | Smart Life / Tuya, Tapo, Blink : identifiants, et ton téléphone pour les codes de vérification |
| Un deuxième écran | Seulement pour Tuya : un QR code s'affiche à l'écran et se scanne avec l'appli Smart Life. Ouvre Foyer sur un ordinateur (ou une tablette) et scanne avec le téléphone. |

### Installer sans être chez toi

| Étape | À distance ? | Comment |
|---|---|---|
| Copier les fichiers, lancer Docker | Oui | UGREENlink : `https://ug.link/ton-identifiant` dans un navigateur |
| Accès HTTPS | Oui avec l'**option A** | Tout se règle sur le site de Cloudflare |
| Compte Home Assistant, jeton | Oui | Assistant de Foyer (étape 6) |
| Ajouter Tuya, Tapo, Blink, litière… | Oui | Foyer > Appareils > Ajouter une marque (étape 7) |
| HACS et intégrations communautaires | Oui pour installer HACS ; voir [Annexe C](#c-ouvrir-home-assistant-à-distance-temporairement) pour télécharger une intégration communautaire (Petkit) |
| Option B (ports de la box) | Non, en général | L'interface de la box n'est accessible que depuis la maison |

**Seul prérequis :** UGREENlink doit être activé sur le NAS. C'est souvent fait lors de la mise
en service du NAS (association au compte UGREEN). Sinon, quelqu'un sur place doit l'activer
une fois : **Panneau de configuration > Connexion de l'appareil > Accès à distance**, activer
UGREENlink et choisir un identifiant.

### Quelle option d'accès extérieur choisir ?

Les deux donnent un lien `https://` qui marche partout, sans application ni réglage sur le téléphone.

| | Option A : Cloudflare Tunnel | Option B : Nginx Proxy Manager + DuckDNS |
|---|---|---|
| Coût | Nom de domaine (≈ 10 €/an) | Gratuit |
| Adresse | `https://maison.ton-domaine.fr` | `https://ton-nom.duckdns.org` |
| Ports à ouvrir sur la box | **Aucun** | 80 et 443 |
| Installation à distance | **Oui** | Non (réglage de la box) |
| Fonctionne avec une box 4G/5G ou une IP partagée | Oui | Non |
| Adresse IP de la maison visible | Non | Oui |

**Recommandation : option A**, et c'est la seule possible si tu installes à distance.

---

## 3. Copier les fichiers sur le NAS

### 3.1 Se connecter au NAS

- **Sur place :** l'adresse habituelle du NAS dans le navigateur.
- **À distance :** ouvre `https://ug.link/ton-identifiant` (ou l'application UGREEN NAS) et connecte-toi avec ton compte du NAS.

### 3.2 Installer Docker

**Centre d'applications** > recherche **Docker** > Installer.

### 3.3 Copier les fichiers

1. Ouvre **Fichiers** et va dans le dossier `/volume1/docker` (Volume 1 > `docker` ; crée le dossier `docker` s'il n'existe pas).
2. Dézippe `foyer.zip` sur ton ordinateur et **téléverse tout son contenu** directement dans `/volume1/docker`
   (bouton Téléverser, ou glisser-déposer dans la fenêtre Fichiers).

Tu dois obtenir :

```
/volume1/docker/
├── docker-compose.yml
├── .env.example
├── README.md
├── app/
└── go2rtc/
```

> Si `/volume1/docker` contient déjà d'autres projets, vérifie qu'aucun dossier ne s'appelle déjà `app`, `homeassistant`, `go2rtc`, `foyer-data` ou `npm`, et qu'il n'y a pas d'autre `docker-compose.yml` : il serait remplacé.

> Les fichiers qui commencent par un point (`.env.example`) sont masqués par défaut sur Mac et parfois dans Fichiers. Active l'affichage des fichiers cachés si tu ne le vois pas.

### 3.4 Préparer le fichier de réglages `.env`

Le plus simple, à distance comme sur place : **prépare-le sur ton ordinateur**, puis téléverse-le.

1. Sur ton ordinateur, copie `.env.example` en `.env` (avec le point, sans extension).
2. Ouvre `.env` dans un éditeur de texte brut (Bloc-notes, TextEdit en mode texte, VS Code).
3. Remplace la valeur de `APP_PASSWORD` par une phrase longue que toi seul connais, par ex. `canard-violon-tempete-orange`.
   C'est le mot de passe de Foyer, et il **protège aussi l'assistant d'installation** : il est obligatoire.
4. Laisse le reste tel quel pour l'instant. Tu ajouteras `TUNNEL_TOKEN` à l'étape 4.

---

## 4. Créer l'accès extérieur HTTPS

On le fait **avant** de lancer Foyer : à distance, c'est par ce lien que tu feras toute la suite.
Choisis **une seule** des deux options.

### Option A : Cloudflare Tunnel (recommandée)

Le NAS ouvre lui-même une connexion sortante vers Cloudflare : aucun port n'est ouvert
sur ta box, ton adresse IP reste cachée, et Cloudflare fournit le certificat HTTPS.

#### A.1 Avoir un nom de domaine chez Cloudflare

1. Crée un compte gratuit sur **dash.cloudflare.com**.
2. Deux possibilités :
   - **Acheter le domaine chez Cloudflare** (menu **Domain Registration > Register Domains**), par ex. `famille-dupont.com`. Il est configuré tout seul.
   - **Utiliser un domaine acheté ailleurs** (OVH, Gandi…) : dans Cloudflare, **Add a domain**, choisis le plan **Free**, puis remplace chez ton registrar les « serveurs DNS » par les deux indiqués par Cloudflare. L'activation prend de quelques minutes à quelques heures ; Cloudflare envoie un e-mail quand c'est actif.

#### A.2 Créer le tunnel

1. Dans le tableau de bord Cloudflare : **Networking > Tunnels** > **Create a tunnel**.
   (Selon les comptes, ce menu se trouve aussi sous **Zero Trust > Networks > Tunnels**.)
2. Type **Cloudflared**, nom : `nas-maison`, puis **Create**.
3. Choisis l'environnement **Docker**. Cloudflare affiche une commande du type :
   ```
   docker run cloudflare/cloudflared:latest tunnel --no-autoupdate run --token eyJhIjoi…
   ```
   Copie **uniquement la longue chaîne après `--token`**.
4. Dans ton fichier `.env` : `TUNNEL_TOKEN=eyJhIjoi…` (une seule ligne, sans espace).
5. Dans `docker-compose.yml` (sur ton ordinateur ou avec l'éditeur de Fichiers), retire les `#` devant les 6 lignes du bloc `cloudflared` (option A). Respecte l'indentation : `cloudflared:` doit être aligné sous `go2rtc:`.
6. Téléverse `.env` et `docker-compose.yml` dans `/volume1/docker` (remplace les fichiers existants).

Laisse la page Cloudflare ouverte : le tunnel apparaîtra **Healthy** (connecté) à l'étape 5.

#### A.3 Publier Foyer

1. Dans le tunnel, onglet **Routes** (ou **Public Hostname** selon l'affichage) > **Add route** > **Published application**.
2. Remplis :

| Champ | Valeur |
|---|---|
| Subdomain | `maison` |
| Domain | ton domaine |
| Service / URL | `http://localhost:8088` |

3. Enregistre.

> Ne publie **pas** Home Assistant (port 8123) de façon permanente : tout passe par Foyer.

#### A.4 Facultatif : double verrou Cloudflare Access

Pour qu'un inconnu ne puisse même pas voir la page de connexion :

1. **Zero Trust > Access > Applications > Add an application > Self-hosted**.
2. Domaine : `maison.ton-domaine.fr`.
3. Règle : **Allow**, critère **Emails**, avec ton adresse (et celles de ta famille).

À la première ouverture, Cloudflare envoie un code par e-mail, puis s'en souvient pendant la
durée choisie (ex. 1 mois). Rien à installer sur le téléphone. Choisis une durée de session
longue : l'application installée doit refaire la vérification à chaque expiration.

---

### Option B : Nginx Proxy Manager + DuckDNS (gratuite)

À faire **sur place** : elle demande de régler la box. La box transmet les ports 80 et 443 au
NAS, Nginx Proxy Manager obtient un certificat HTTPS gratuit (Let's Encrypt), et DuckDNS
fournit une adresse fixe même si l'adresse IP de ta box change.

> Prérequis : une adresse IPv4 publique **complète**. Ça ne marche pas avec une box 4G/5G ni
> avec une IP partagée (voir [Dépannage](#13-dépannage)). Dans ce cas, prends l'option A.

#### B.1 Donner une adresse fixe au NAS

1. UGOS Pro : **Panneau de configuration > Réseau**, note l'adresse IP du NAS (ex. `192.168.1.10`).
2. Dans l'interface de ta box, section **DHCP / baux statiques**, réserve cette adresse pour le NAS.

#### B.2 Créer l'adresse DuckDNS

1. Va sur **duckdns.org**, connecte-toi (Google, GitHub…).
2. Choisis un nom, par ex. `maison-dupont` → `maison-dupont.duckdns.org`.
3. Note le **token** affiché en haut de la page.
4. Dans `.env` : `DUCKDNS_SUBDOMAIN=maison-dupont` et `DUCKDNS_TOKEN=le-token`.
5. Dans `docker-compose.yml`, retire les `#` devant les blocs `nginx-proxy-manager` et `duckdns` (option B). Garde l'indentation alignée sous `go2rtc:`.

#### B.3 Ouvrir les ports sur la box

Dans l'interface de ta box, section **Redirection de ports / NAT** :

| Port externe | Vers | Port interne | Protocole |
|---|---|---|---|
| 80 | IP du NAS | 8880 | TCP |
| 443 | IP du NAS | 8443 | TCP |

N'ouvre **aucun autre port** (ni 8088, ni 8123, ni 8181).

La configuration de Nginx Proxy Manager se fait après le lancement des conteneurs (étape 5.3).

---

## 5. Lancer les conteneurs

### 5.1 Créer le projet

1. Ouvre l'application **Docker** > **Projet** > **Créer**.
2. Nom du projet : `foyer`.
3. Chemin : sélectionne le dossier `/volume1/docker`. UGOS détecte le `docker-compose.yml` présent ; choisis de l'utiliser.
4. Valide et lance le projet. Le premier démarrage télécharge les images (quelques minutes).

Doivent être **en cours d'exécution** : `homeassistant`, `foyer`, `go2rtc`, et `cloudflared` (option A)
ou `nginx-proxy-manager` et `duckdns` (option B).

> Si le projet refuse de démarrer en citant `/run/dbus`, supprime la ligne `- /run/dbus:/run/dbus:ro` du `docker-compose.yml` (elle ne sert qu'au Bluetooth) et relance.

### 5.2 Option A : vérifier le lien

Sur Cloudflare, le tunnel passe à **Healthy**. Ouvre `https://maison.ton-domaine.fr` :
la page de connexion de Foyer s'affiche avec le cadenas HTTPS.

### 5.3 Option B : configurer Nginx Proxy Manager

1. Ouvre `http://IP_DU_NAS:8181` (depuis la maison).
2. Crée ton compte administrateur à la première connexion.
   (Sur les anciennes versions : `admin@example.com` / `changeme`, à changer immédiatement.)
3. **Hosts > Proxy Hosts > Add Proxy Host**, onglet **Details** :

| Champ | Valeur |
|---|---|
| Domain Names | `maison-dupont.duckdns.org` |
| Scheme | `http` |
| Forward Hostname / IP | `host.docker.internal` |
| Forward Port | `8088` |
| Block Common Exploits | activé |
| Websockets Support | activé |

4. Onglet **SSL** : **Request a new SSL Certificate**, active **Force SSL** et **HTTP/2 Support**, accepte les conditions Let's Encrypt, puis **Save**.
5. Vérifie depuis ton téléphone **en 4G/5G (Wi-Fi coupé)** : `https://maison-dupont.duckdns.org`.

---

## 6. Relier Home Assistant depuis Foyer

1. Ouvre ton lien HTTPS et connecte-toi avec ton `APP_PASSWORD`.
2. Un bandeau indique « Home Assistant n'est pas encore relié » (une simulation s'affiche en attendant).
   Touche **Relier Home Assistant** (aussi dans **Réglages**).

   <img src="docs/images/reglages.png" alt="Réglages de Foyer : connexion, Home Assistant, marques et intégrations, HACS" width="85%">
3. Au tout premier démarrage, Home Assistant met une à deux minutes à être prêt. Si Foyer
   l'indique, patiente et touche **Réessayer**.
4. Foyer te propose de **créer ton compte Home Assistant** : prénom, identifiant, mot de passe.
   Il crée le compte, règle la langue (français), le fuseau horaire et les unités, puis crée
   son propre jeton d'accès. La page se recharge : le bandeau disparaît et le point en bas du menu
   indique **Connecté**.

Garde l'identifiant et le mot de passe Home Assistant : ils servent pour l'appli Home Assistant
(notifications, étape 10) et pour l'[Annexe C](#c-ouvrir-home-assistant-à-distance-temporairement).

> Si un compte Home Assistant existe déjà, Foyer demande simplement de s'y connecter (et le code
> à 6 chiffres si la vérification en deux étapes est activée). Le mot de passe n'est pas enregistré.

> Méthode manuelle (sur place, facultative) : créer un jeton dans Home Assistant > Profil > Sécurité >
> Jetons d'accès longue durée, le mettre dans `.env` à `HA_TOKEN=`, puis redémarrer `foyer`.
> Ce jeton est alors prioritaire sur celui de l'assistant.

---

## 7. Ajouter tes appareils

Tout se passe dans Foyer : **Appareils > Ajouter une marque** (suggestions), ou **Réglages >
Marques et intégrations** pour la liste complète, la recherche et les marques déjà installées.
Foyer affiche les mêmes formulaires que Home Assistant, en français. Une fois une marque
ajoutée, ses appareils arrivent dans **Appareils**, filtre **Non placés**.

<p align="center">
  <img src="docs/images/ajouter-une-marque.png" alt="Formulaire d'ajout de la marque Tuya / Smart Life dans Foyer" width="85%">
</p>

### 7.1 Thermomètres / déshumidificateurs Tuya (et litière Tuya)

1. **Tuya / Smart Life**.
2. Code utilisateur : dans l'appli Smart Life (ou Tuya Smart), onglet **Moi** > icône réglages > **Compte et sécurité** > **Code utilisateur**.
3. Un **QR code** s'affiche. Ouvre Foyer sur un ordinateur ou une tablette pour cette étape, puis
   scanne-le avec l'appli Smart Life (icône de scan en haut de l'onglet **Moi**) et confirme dans l'appli.
4. Touche **Continuer** dans Foyer : tous les appareils du compte arrivent, déshumidificateurs,
   capteurs, et la litière si c'est un modèle Tuya (c'est le cas de beaucoup de litières vendues en ligne).

### 7.2 Ampoule Tapo

1. **TP-Link Tapo & Kasa**.
2. Laisse l'adresse vide pour que Home Assistant cherche sur le réseau de la maison (ça marche
   à distance : c'est le NAS qui cherche), ou indique l'adresse IP de l'ampoule (appli Tapo > ampoule > réglages > infos).
3. E-mail et mot de passe du compte Tapo.

### 7.3 Litière d'une autre marque

| Marque | Comment |
|---|---|
| Modèle Tuya / Smart Life | Déjà faite à l'étape 7.1 |
| Litter-Robot (Whisker) | **Litter-Robot** dans la liste des marques |
| Petkit (Pura X, Pura Max…) | Intégration communautaire : HACS (7.5) puis [Annexe C](#c-ouvrir-home-assistant-à-distance-temporairement) |

### 7.4 Caméras et alarme Blink

1. **Blink**, avec l'e-mail et le mot de passe du compte Blink.
2. Entre le code reçu par e-mail ou SMS.
3. Tu obtiens : l'alarme (armer / désarmer), une caméra par appareil Blink (dernière image),
   la détection de mouvement, la batterie et la température.

Le **Sync Module** est obligatoire pour les Blink Outdoor et Indoor (sur piles), exactement comme
dans l'appli Blink. Les Blink Mini et la sonnette Blink fonctionnent sans.
Blink ne fournit **pas de direct vidéo** en dehors de son application : voir l'[étape 10](#10-caméras-blink-et-notifications).

### 7.5 HACS (intégrations communautaires)

À faire seulement si tu en as besoin (Petkit, Tuya en local…).

1. **Réglages > Installer HACS**. Foyer le télécharge et redémarre Home Assistant (environ une minute).
2. **Réglages > Configurer HACS** : coche les quatre confirmations.
3. Foyer affiche une adresse (`github.com/login/device`) et un code : ouvre l'adresse, connecte-toi
   à GitHub (compte gratuit) et entre le code. La fenêtre de Foyer se met à jour toute seule.

Télécharger ensuite une intégration communautaire se fait dans l'interface de Home Assistant :
voir l'[Annexe C](#c-ouvrir-home-assistant-à-distance-temporairement) si tu n'es pas chez toi.
Une fois téléchargée et Home Assistant redémarré, ajoute-la depuis **Marques et intégrations** comme les autres.

### 7.6 Radiateurs à fil pilote (Heatzy)

1. Configure d'abord le module dans l'**appli Heatzy** (Wi-Fi) et vérifie que tu peux changer de mode depuis l'appli.
2. Installe l'intégration communautaire **Heatzy** : dans Home Assistant, **HACS**, recherche **Heatzy** (dépôt `cyr-ius/hass-heatzy`), **Télécharger**, puis redémarre le conteneur `homeassistant` (voir 7.5 et l'annexe C si tu n'es pas chez toi).
3. Dans Foyer : **Réglages > Marques et intégrations**, recherche **Heatzy**, entre l'e-mail et le mot de passe du compte Heatzy.
4. Le radiateur arrive dans **Appareils**, filtre **Non placés**. Sa tuile affiche ses modes (Confort, Éco, Hors-gel…).

Règle la **molette du radiateur au-dessus de la température voulue** (par exemple 22 °C pour viser 19 °C) : sinon son thermostat interne coupe avant que la pièce soit chaude.

### 7.7 Thermostat

Un module fil pilote ne règle pas une température : il choisit un mode. Le thermostat de Foyer compare un **thermomètre** de la pièce à une **cible** et fait passer les radiateurs en **Confort** tant que la cible n'est pas atteinte, puis en **Éco** (ou Hors-gel, ou Arrêt).

1. **Routines > Nouveau thermostat**.
2. Choisis le **thermomètre** de la pièce (loin du radiateur et des fenêtres) et coche les **radiateurs**.
3. **Programme** : des plages horaires, par exemple 19 °C à partir de 6 h 30, 17 °C à partir de 22 h 30. Chaque plage s'applique jusqu'à la suivante, et peut être limitée à certains jours.
   **Fixe** : une seule température à toute heure. **Hors-gel** : absence ou vacances.
4. **Précision** : ± 0,3 °C par défaut. La chauffe démarre à 18,7 °C et s'arrête à 19,3 °C pour une cible de 19 °C, et ne bascule jamais plus d'une fois toutes les 3 minutes.
5. **Enregistrer** : la tuile apparaît dans la pièce du thermomètre ou du radiateur.

Sur la tuile, les boutons **− / +** changent la cible de 0,5 °C jusqu'au prochain changement du programme (« reprendre le programme » annule). Le thermostat tourne sur le NAS, même application fermée, et chaque bascule est notée dans **Routines > Journal**. Si le thermomètre ne répond plus, les radiateurs restent dans leur mode et le journal le signale.

Ne pilote pas les mêmes radiateurs avec une routine **et** un thermostat : le thermostat reprendrait la main.

**Éteindre un thermostat** : l'interrupteur en haut de la tuile (ou le bouton ⏻ de la carte compacte) coupe ses radiateurs et met son programme en pause. Le hors-gel reste actif : sous 7 °C, la chauffe repart.

**Carte compacte** : en mode personnalisation, donne la petite taille à la tuile du thermostat. Elle devient une jauge arrondie : fais glisser le curseur le long de l'arc (de 7 à 28 °C, par pas de 0,5 °C). Le point gris sur l'arc indique la température de la pièce. Au clavier, les flèches règlent la cible.

#### Chauffage de toute la maison

Dès qu'un thermostat existe, la carte **Chauffage de la maison** s'affiche en haut de l'accueil :

- **− / +** : change la consigne de toutes les pièces qui suivent la maison, jusqu'au prochain créneau ;
- **Programme / Fixe / Hors-gel** : le mode de toute la maison ;
- **l'interrupteur** : coupe tout le chauffage (hors-gel sous 7 °C) ;
- **Programme** : les créneaux communs, un jeu pour la semaine (L à V) et un pour le week-end (S, D), avec la liste des pièces qui les suivent et leur **écart** (−0,5 °C pour une chambre plus fraîche, par exemple). Une pièce décochée garde son propre programme ;
- **Régler par pièce** : une grande jauge pour choisir une consigne, « garder les écarts » ou « même partout », pendant « jusqu'au prochain créneau », « 3 h » ou « jusqu'à nouvel ordre », et un interrupteur par pièce.

<p align="center">
  <img src="docs/images/mobile-programme-chauffage.png" alt="Programme de chauffage de la maison : créneaux semaine et week-end, pièces qui suivent le programme" width="300">
</p>

Un réglage fait sur la tuile d'une pièce reste prioritaire jusqu'au prochain créneau. Un réglage de la maison efface les réglages des pièces. Pour qu'un thermostat suive ou quitte la maison, ouvre-le (⋯) et choisis **Programme : celui de la maison / programme propre**.

À la première ouverture de cette version, Foyer crée le programme de la maison à partir des créneaux de ton premier thermostat. Ce thermostat le suit donc tout de suite, sans rien changer à son fonctionnement.

### 7.8 Retirer une marque

**Réglages > Marques et intégrations**, icône corbeille à côté de la marque, puis **Confirmer**.
Ses appareils disparaissent de Home Assistant et de Foyer.

---

### 7.9 Distributeur de croquettes

Un distributeur Tuya / Smart Life s'ajoute comme les autres appareils Tuya : ajoute-le dans Smart Life, puis recharge l'intégration Tuya dans Home Assistant (Paramètres > Appareils et services > Tuya > ⋯ > Recharger).

Home Assistant le présente surtout comme un **nombre** (« Nourrir », `manual_feed`…) : y écrire 2 distribue 2 portions. Foyer le reconnaît et affiche sur sa tuile un sélecteur de portions et un bouton **Servir**. Il faut appuyer deux fois (Servir, puis Confirmer) pour éviter une distribution par erreur. La réserve et les alertes du distributeur s'affichent en dessous quand Home Assistant les fournit.

Garde les repas programmés **dans l'application du distributeur** : ton chat mange même si le NAS, Internet ou Home Assistant est coupé. Pour un repas supplémentaire à heure fixe depuis Foyer : **Routines**, action **Servir (portions)**.

Si aucun bouton Servir n'apparaît, ouvre l'appareil dans Home Assistant (Paramètres > Appareils > ton distributeur) et regarde ses entités : sans entité « nombre », l'intégration Tuya officielle ne gère pas ce modèle et il faut passer par Tuya Local (HACS).

## 8. Installer l'application sur le téléphone

Il suffit d'ouvrir le lien `https://` une fois et de l'ajouter à l'écran d'accueil.

**Android (Chrome)**
1. Ouvre le lien, connecte-toi avec ton mot de passe Foyer.
2. Menu **⋮** > **Installer l'application** (ou **Ajouter à l'écran d'accueil**).
   Tu peux aussi passer par Foyer > **Réglages** > **Installer Foyer**.

**iPhone / iPad (Safari obligatoire)**
1. Ouvre le lien **dans Safari**, connecte-toi.
2. Bouton **Partager** > **Sur l'écran d'accueil** > **Ajouter**.

**Ordinateur (Chrome, Edge)** : icône d'installation dans la barre d'adresse.

La connexion reste active 90 jours sur chaque appareil. Pour la famille : donne-leur le lien et le mot de passe.

---

## 9. Construire ton tableau de bord

<p align="center">
  <img src="docs/images/personnaliser.png" alt="Mode personnalisation : tuiles déplaçables et redimensionnables, pièces réordonnables" width="85%">
</p>

| Je veux… | Où |
|---|---|
| Renommer un appareil, changer son icône | **Appareils** > touche le nom de l'appareil |
| Ranger un appareil dans une pièce | **Appareils** > menu déroulant à droite de la ligne |
| Créer, renommer, réordonner des pièces | **Accueil** > **Personnaliser** > `+ Pièce`, crayon, flèches |
| Déplacer ou agrandir une tuile | **Personnaliser** : glisser-déposer (ordinateur) ou flèches ; bouton taille |
| Ajouter des infos sur une tuile | **Personnaliser** > crayon de la tuile > coche les capteurs ou boutons à afficher |
| Piloter plusieurs appareils d'un coup | **Appareils** > **Nouveau groupe** |
| Éteindre ou allumer toutes les lumières | **Accueil** > touche le nombre de lumières allumées (s'il y en a une allumée, tout s'éteint) |
| Lire une valeur précise sur un graphique | Glisse le doigt dessus : la mesure et son heure s'affichent |
| Automatiser | **Routines** > **Nouvelle routine** |
| Avoir un bouton sur l'accueil | Une routine **sans déclencheur** devient un bouton sur l'accueil |

Exemple pour la litière : place l'état de la litière en tuile large, puis avec le crayon
ajoute le niveau du bac, le nombre de passages et le bouton « Nettoyer ».

Idées de routines :
- **Chambre trop humide** : quand l'humidité de la chambre dépasse 60, allumer le déshumidificateur.
- **Bac presque plein** : quand le bac dépasse 80 %, me notifier.
- **Je pars** (bouton) : tout éteindre, armer Blink.
- **Armer Blink la nuit** : chaque jour à 23:00.
- **Mouvement au jardin** : si mouvement Blink **et** alarme armée, allumer le salon et me notifier.

Les routines tournent sur le NAS : elles fonctionnent même quand personne n'a l'application ouverte.

<p align="center">
  <img src="docs/images/routines.png" alt="Liste des routines et des thermostats" width="85%">
</p>

---

## 10. Caméras, Blink et notifications

<p align="center">
  <img src="docs/images/cameras.png" alt="Page Caméras : caméras RTSP en direct et dernière image Blink" width="85%">
</p>

### Caméras Blink

Chaque caméra Blink affiche sa **dernière image** avec un bouton **Photo** (nouvelle capture)
et, dans le plein écran, **Enregistrer un clip**. L'image se met aussi à jour à chaque mouvement détecté.

Limites de Blink, quelle que soit l'application : pas de direct vidéo hors de l'appli Blink,
et chaque photo consomme de la batterie. Évite les routines qui prennent une photo toutes les minutes.

### Caméras ONVIF (Tapo C200, Reolink, Imou…) : la méthode simple

1. Dans l'appli de la caméra, active l'**ONVIF** (ou le compte de la caméra) avec un identifiant et un
   mot de passe simples (lettres et chiffres). Pour une Tapo : appli Tapo > caméra > réglages >
   **Paramètres avancés** > **Compte de la caméra**.
2. Dans Foyer : **Caméras** > **Caméra ONVIF**. Foyer cherche les caméras sur le réseau de la maison ;
   choisis la tienne, ou tape son adresse IP (ajoute `:port` seulement si l'appli indique un port ONVIF).
3. Saisis l'identifiant et le mot de passe ONVIF, puis **Se connecter**.
4. Choisis le flux : **Haute qualité**, ou **Économe** (ménage le processeur du NAS et passe mieux en 4G).
   Donne un nom, puis **Ajouter la caméra**.

Foyer déclare lui-même le flux dans go2rtc : rien à modifier à la main. Rien n'est ouvert vers Internet,
le NAS lit la caméra sur ton réseau.

### Caméras RTSP : flux manuel

Si la caméra ne parle pas ONVIF :

1. Active le flux RTSP sur la caméra (même réglage **Compte de la caméra** pour une Tapo).
2. Ouvre `go2rtc/go2rtc.yaml` (Fichiers, à distance ou non) et ajoute la caméra sous `streams:` :
   ```yaml
   streams:
     salon: rtsp://identifiant:motdepasse@192.168.1.50:554/stream1
   ```
3. Redémarre le conteneur `go2rtc`.
4. Dans Foyer : **Caméras** > **Flux manuel** > type **Vidéo MJPEG**, adresse :
   `http://127.0.0.1:1984/api/stream.mjpeg?src=salon`

Le flux passe par le NAS : il reste visible depuis l'extérieur sans exposer la caméra.
Compte environ un cœur de processeur par flux regardé en même temps.

### Caméras déjà dans Home Assistant

Les caméras ajoutées comme marque (Tapo, ONVIF, Ring…) apparaissent toutes seules dans **Caméras**.

### Notifications push sur le téléphone

Les notifications des routines s'affichent dans Foyer quand l'application est ouverte. Pour les recevoir **application fermée** :

1. Installe l'application **Home Assistant** (Android / iOS) et connecte-la à Home Assistant avec ton identifiant de l'étape 6
   (depuis la maison : `http://IP_DU_NAS:8123` ; à distance : voir l'[Annexe C](#c-ouvrir-home-assistant-à-distance-temporairement)).
2. Dans Home Assistant : **Outils de développement > Actions**, tape `notify.mobile_app` et note le nom proposé (ex. `notify.mobile_app_pixel_8`).
3. Dans `.env` : `NOTIFY_SERVICE=notify.mobile_app_pixel_8`, puis redémarre `foyer`.

Cette étape installe une application sur le téléphone, mais elle est **facultative** : tout le reste fonctionne avec le seul lien HTTPS.

---

## 11. Mises à jour et sauvegardes

### Mettre à jour

| Quoi | Comment |
|---|---|
| Home Assistant, go2rtc, cloudflared | Docker > Projet `foyer` > mettre à jour les images (ou **Arrêter** puis **Construire / Démarrer** avec récupération de la dernière image) |
| Foyer | Automatique : redémarre le conteneur `foyer` (voir ci-dessous). Ta configuration (`foyer-data/`) n'est jamais touchée. |

Après une mise à jour de Foyer, l'application installée peut afficher l'ancienne version une fois :
ferme-la et rouvre-la.

### Mise à jour automatique de Foyer

À chaque démarrage, le conteneur `foyer` regarde le dernier commit de la branche `main` sur GitHub
(`Rycrem/Foyer`) avant de lancer le serveur :

- même version : il démarre tout de suite ;
- nouvelle version : il télécharge le dossier `app/`, vérifie qu'il est complet et sans erreur,
  puis remplace `server.js`, `maj.js` et `public/` (quelques secondes) ;
- GitHub injoignable ou vérification en échec : il démarre sur la version déjà installée.

Pour mettre à jour : **Docker > Conteneurs > `foyer` > Redémarrer** (ou `docker compose restart foyer`).
Un redémarrage du NAS fait la même chose. Le journal du conteneur affiche une ligne `[maj]` :
`code mis à jour vers …`, `déjà à jour …` ou `mise à jour impossible …`.

**À faire une seule fois** pour l'activer :

1. Copie le nouveau dossier `app/` (avec `app/maj.js`) dans `/volume1/docker/app`, comme une mise à jour manuelle.
2. Dans `docker-compose.yml`, bloc `foyer`, remplace la ligne `command:` par :
   ```yaml
       command: sh -c "node /app/maj.js; exec node /app/server.js"
   ```
   Le dossier `./app` doit être monté sur `/app` **sans** `:ro` (le conteneur doit pouvoir y écrire).
   S'il est monté ailleurs, remplace `/app` par ce chemin dans la commande.
3. Relance le projet `foyer` dans Docker (ou `docker compose up -d foyer`).

Réglages facultatifs dans `.env` (voir l'[Annexe A](#a-variables-du-fichier-env)) : `MAJ_AUTO=non` fige la
version actuelle, `CODE_BRANCH` suit une autre branche (pour tester une modification avant de la fusionner).

Ce qui ne se met **pas** à jour tout seul : `docker-compose.yml`, `.env` et les images (Home Assistant,
go2rtc, Node.js). Si une modification de Foyer en a besoin, ce sera dit dans la PR.

### Sauvegarder

À inclure dans la sauvegarde du NAS (application **Sauvegarde** d'UGOS, vers un disque USB ou un cloud) :

| Dossier / fichier | Contenu |
|---|---|
| `/volume1/docker/.env` | Mots de passe et jetons |
| `/volume1/docker/foyer-data/` | Pièces, noms, groupes, routines, caméras ajoutées, jeton Home Assistant |
| `/volume1/docker/homeassistant/` | Toute la configuration Home Assistant |
| `/volume1/docker/go2rtc/` | Tes caméras RTSP |

Copie ponctuelle de la configuration Foyer : **Réglages > Sauvegarde > Exporter / importer**.

---

## 12. Sécurité : la liste à vérifier

- [ ] `APP_PASSWORD` est une phrase longue, jamais réutilisée ailleurs.
- [ ] Seul Foyer est publié : ni Home Assistant (8123), ni go2rtc (1984), ni l'admin Nginx (8181) ne sont accessibles depuis Internet (sauf temporairement, Annexe C, protégé par Cloudflare Access).
- [ ] Option B : seuls les ports 80 et 443 sont redirigés sur la box.
- [ ] L'interface d'administration du NAS n'est accessible à distance que par UGREENlink, avec un mot de passe fort (et la vérification en deux étapes si UGOS la propose).
- [ ] Le compte Home Assistant a un mot de passe fort.
- [ ] Le dossier `/volume1/docker` n'est pas partagé publiquement (il contient `.env` et le jeton dans `foyer-data/`).

Foyer bloque une adresse pendant 15 minutes après 8 mots de passe erronés. Pour déconnecter
tous les appareils d'un coup : supprime `foyer-data/sessions.json` et redémarre `foyer`.

---

## 13. Dépannage

| Symptôme | Cause probable | Solution |
|---|---|---|
| Bandeau « Home Assistant n'est pas encore relié » | Étape 6 pas encore faite | Touche **Relier Home Assistant** |
| « Home Assistant ne répond pas encore » | Premier démarrage en cours (1 à 2 min), ou conteneur arrêté | Patiente puis **Réessayer** ; vérifie le conteneur `homeassistant` |
| « Définis d'abord APP_PASSWORD » | `APP_PASSWORD` vide | Renseigne-le dans `.env`, redémarre `foyer` |
| Point rouge « Hors ligne » | Home Assistant arrêté, ou jeton supprimé dans HA | Vérifie le conteneur ; sinon **Réglages > Relier un autre compte** |
| « Mot de passe incorrect » alors qu'il est bon | `.env` modifié sans redémarrer `foyer` | Redémarre `foyer` |
| « Trop d'essais » | 8 erreurs de suite | Attends 15 minutes |
| Journal `[maj] mise à jour impossible` | GitHub injoignable depuis le NAS, ou nouvelle version incomplète | Foyer tourne sur la version déjà installée ; il réessaiera au prochain redémarrage |
| La mise à jour automatique ne se fait pas | Ancienne ligne `command:`, ou `./app` monté en `:ro` | Vérifie le bloc `foyer` du compose (section 11) |
| QR code Tuya qui ne s'affiche pas | Le NAS n'a pas accès à Internet, ou bloqueur de contenu | Désactive le bloqueur pour ton adresse ; le texte du QR s'affiche à la place |
| « Installation impossible » pour HACS | Le NAS n'atteint pas GitHub, ou volume `/ha-config` absent | Vérifie la ligne `./homeassistant:/ha-config` du compose, puis réessaie |
| Le tunnel Cloudflare reste « Down » | Jeton mal copié, ou bloc `cloudflared` encore commenté | Vérifie `TUNNEL_TOKEN` et le compose, regarde le journal de `cloudflared` |
| Erreur 502 sur l'adresse publique | Foyer arrêté, ou mauvais service | Option A : `http://localhost:8088` ; option B : `host.docker.internal` port `8088` |
| Option B : le certificat SSL échoue | Port 80 non redirigé, ou IP partagée | Vérifie la redirection 80 → 8880 ; sinon passe à l'option A |
| Comment savoir si mon IP est partagée ? | Box 4G/5G, ou certaines lignes en IPv4 partielle | Compare l'IP WAN affichée par la box avec celle de `ifconfig.me` : si elles diffèrent, ou si l'IP WAN commence par `100.64` à `100.127`, elle est partagée. Certains opérateurs proposent une IPv4 complète gratuite depuis l'espace client. |
| Bouton « Installer » absent | Page ouverte en `http://` | L'installation exige le lien `https://` |
| iPhone : pas d'option « Sur l'écran d'accueil » | Lien ouvert dans un autre navigateur | Ouvre-le dans Safari |
| Un appareil Tuya « Indisponible » | Hors ligne dans Smart Life | Vérifie-le dans l'appli Smart Life (l'intégration Tuya passe par Internet) |
| Une caméra RTSP reste noire | Identifiants RTSP ou adresse de la caméra | Le journal du conteneur `go2rtc` indique l'erreur ; vérifie le compte caméra et l'IP |
| Mot de passe Foyer oublié | — | Change `APP_PASSWORD` dans `.env`, redémarre `foyer` |

**Journaux :** Docker > Conteneurs > nom du conteneur > **Journal**. Celui de `foyer` indique
la connexion à Home Assistant, chaque routine déclenchée et les échecs de connexion.

---

## 14. Annexes

### A. Variables du fichier `.env`

| Variable | Obligatoire | Rôle |
|---|---|---|
| `PORT` | oui | Port de Foyer sur le NAS (8088) |
| `APP_PASSWORD` | oui | Mot de passe de Foyer (protège aussi l'assistant d'installation) |
| `TZ` | oui | Fuseau horaire des routines (`Europe/Paris`) |
| `HA_URL` | oui | Adresse de Home Assistant vue par Foyer (`http://127.0.0.1:8123`) |
| `HA_TOKEN` | non | Jeton Home Assistant manuel ; vide = celui créé par l'assistant |
| `NOTIFY_SERVICE` | non | Service de notification push (ex. `notify.mobile_app_pixel_8`) |
| `MAJ_AUTO` | non | `non` désactive la mise à jour automatique de Foyer au démarrage (par défaut : `oui`) |
| `CODE_BRANCH` | non | Branche GitHub suivie par la mise à jour automatique (par défaut : `main`) |
| `TUNNEL_TOKEN` | option A | Jeton du tunnel Cloudflare |
| `DUCKDNS_SUBDOMAIN` | option B | Nom DuckDNS, sans `.duckdns.org` |
| `DUCKDNS_TOKEN` | option B | Token DuckDNS |

### B. Ports et fichiers

| Port | Service | Accessible depuis |
|---|---|---|
| 8088 | Foyer | Réseau local + tunnel / proxy |
| 8123 | Home Assistant | Réseau local uniquement |
| 1984, 8554 | go2rtc | Le NAS uniquement |
| 8880, 8443 | Nginx Proxy Manager (option B) | Internet, via la box |
| 8181 | Admin Nginx Proxy Manager (option B) | Réseau local uniquement |

```
/volume1/docker/
├── docker-compose.yml      conteneurs
├── .env                    tes réglages et secrets
├── README.md               ce guide
├── app/
│   ├── server.js           serveur Foyer (Node.js, sans dépendance)
│   ├── maj.js              mise à jour automatique au démarrage
│   ├── .version            créé par maj.js : version installée
│   └── public/             application installable (interface, icônes)
├── go2rtc/go2rtc.yaml      caméras RTSP
├── homeassistant/          créé au 1er démarrage : configuration Home Assistant
├── foyer-data/             créé au 1er démarrage : configuration, sessions, jeton HA
└── npm/                    option B uniquement : Nginx Proxy Manager et certificats
```

### C. Ouvrir Home Assistant à distance, temporairement

Utile pour télécharger une intégration communautaire dans HACS (Petkit…) ou connecter l'appli
Home Assistant quand tu n'es pas chez toi. Nécessite l'option A.

1. Avec Fichiers, ouvre `/volume1/docker/homeassistant/configuration.yaml` et ajoute à la fin :
   ```yaml
   http:
     use_x_forwarded_for: true
     trusted_proxies:
       - 127.0.0.1
       - ::1
   ```
   Redémarre le conteneur `homeassistant`.
2. Cloudflare : **Zero Trust > Access > Applications > Add an application > Self-hosted**,
   domaine `ha.ton-domaine.fr`, règle **Allow** avec ton e-mail. (À faire **avant** l'étape 3.)
3. Dans le tunnel : **Add route > Published application**, sous-domaine `ha`, service `http://localhost:8123`.
4. Ouvre `https://ha.ton-domaine.fr` : code reçu par e-mail, puis connexion avec ton compte Home Assistant.
5. Pour Petkit : menu **HACS** > recherche **Petkit** > **Télécharger**, puis **Paramètres > Système > Redémarrer**.
   Ajoute ensuite Petkit depuis Foyer, comme les autres marques.
6. Quand tu as fini, supprime la route `ha` du tunnel si tu ne t'en sers plus.
   (Garde-la si l'appli Home Assistant doit s'y connecter pour les notifications.)
