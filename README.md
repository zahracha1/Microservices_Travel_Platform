# Travel-Platform Microservices

# 1. Présentation du Projet

Le projet consiste à développer une plateforme de réservation de vols basée sur une architecture microservices en utilisant uniquement Node.js.

L’application est composée de plusieurs services indépendants communiquant entre eux via :

* gRPC (communication synchrone)
* Kafka (communication asynchrone événementielle)

L’architecture expose également :

* une API REST
* une API GraphQL

via une API Gateway centrale.

---

# 2. Architecture Générale du Projet

## Schéma d’architecture

```text
                          ┌────────────────────┐
                          │       Client       │
                          │ Postman / Frontend │
                          └─────────┬──────────┘
                                    │
                       REST / GraphQL Requests
                                    │
                                    v
                    ┌──────────────────────────┐
                    │       API Gateway        │
                    │  Express + Apollo Server │
                    └─────────┬────────────────┘
                              │
                         gRPC Calls
      ┌───────────────────────┼────────────────────────┐
      │                       │                        │
      v                       v                        v
┌──────────────┐      ┌──────────────┐        ┌──────────────┐
│ User Service │      │ FlightService│        │BookingService│
│ SQLite3 DB   │      │ SQLite3 DB   │        │ RxDB NoSQL   │
└──────┬───────┘      └──────┬───────┘        └──────┬───────┘
       │                     │                       │
       └──────────────┬──────┴──────────────┬────────┘
                      │                     │
                      v                     v
                ┌────────────────────────────────┐
                │            Kafka               │
                │     Event Streaming Broker     │
                └────────────────────────────────┘
```

---

# 3. Technologies Utilisées

| Technologie    | Rôle                     |
| -------------- | ------------------------ |
| Node.js        | Développement backend    |
| Express.js     | API REST                 |
| Apollo Server  | API GraphQL              |
| gRPC           | Communication synchrone  |
| Kafka          | Communication asynchrone |
| SQLite3        | Base SQL                 |
| RxDB           | Base NoSQL               |
| Docker         | Conteneurisation         |
| Docker Compose | Orchestration            |

---

# 4. Description des Microservices

## 4.1 User Service

### Responsabilité

Gestion des utilisateurs :

* création
* consultation
* modification
* suppression

### Technologies

* Node.js
* SQLite3
* gRPC
* Kafka Producer

### Base de données

SQLite3 :

```text
users.db
```

---

## 4.2 Flight Service

### Responsabilité

Gestion des vols.

### Fonctionnalités

* création vol
* recherche vol
* modification
* suppression

### Technologies

* Node.js
* SQLite3
* gRPC
* Kafka Producer

### Base de données

SQLite3 :

```text
flights.db
```

---

## 4.3 Booking Service

### Responsabilité

Gestion des réservations.

### Fonctionnalités

* création réservation
* consultation réservation
* annulation réservation

### Technologies

* Node.js
* RxDB
* gRPC
* Kafka Producer / Consumer

### Base de données

RxDB NoSQL :

```text
bookings.snapshot.json
```

---

# 5. Communication gRPC

L’API Gateway communique avec les microservices via gRPC.

Les contrats sont définis dans les fichiers `.proto`.

---

## 5.1 Proto User Service

### Fichier

```text
proto/user.proto
```

### Services

* CreateUser
* GetUser
* GetAllUsers
* UpdateUser
* DeleteUser

---

## 5.2 Proto Flight Service

### Fichier

```text
proto/flight.proto
```

### Services

* CreateFlight
* GetFlight
* SearchFlights
* UpdateFlight
* DeleteFlight

---

## 5.3 Proto Booking Service

### Fichier

```text
proto/booking.proto
```

### Services

* CreateBooking
* GetBooking
* GetUserBookings
* CancelBooking

---

# 6. Description des Endpoints REST

## 6.1 Users Endpoints

| Méthode | Endpoint       | Description           |
| ------- | -------------- | --------------------- |
| GET     | /api/users     | Liste utilisateurs    |
| GET     | /api/users/:id | Obtenir utilisateur   |
| POST    | /api/users     | Créer utilisateur     |
| PUT     | /api/users/:id | Modifier utilisateur  |
| DELETE  | /api/users/:id | Supprimer utilisateur |

---

## 6.2 Flights Endpoints

| Méthode | Endpoint         | Description    |
| ------- | ---------------- | -------------- |
| GET     | /api/flights     | Recherche vols |
| GET     | /api/flights/:id | Obtenir vol    |
| POST    | /api/flights     | Créer vol      |
| PUT     | /api/flights/:id | Modifier vol   |
| DELETE  | /api/flights/:id | Supprimer vol  |

---

## 6.3 Bookings Endpoints

| Méthode | Endpoint                 | Description              |
| ------- | ------------------------ | ------------------------ |
| GET     | /api/bookings/:id        | Obtenir réservation      |
| GET     | /api/users/:id/bookings  | Réservations utilisateur |
| POST    | /api/bookings            | Créer réservation        |
| PATCH   | /api/bookings/:id/cancel | Annuler réservation      |

---

# 7. GraphQL

## 7.1 Queries GraphQL

| Query                | Description              |
| -------------------- | ------------------------ |
| user(id)             | Obtenir utilisateur      |
| users                | Liste utilisateurs       |
| flight(id)           | Obtenir vol              |
| searchFlights        | Recherche vols           |
| booking(id)          | Obtenir réservation      |
| userBookings(userId) | Réservations utilisateur |

---

## 7.2 Mutations GraphQL

| Mutation      | Description           |
| ------------- | --------------------- |
| createUser    | Créer utilisateur     |
| updateUser    | Modifier utilisateur  |
| deleteUser    | Supprimer utilisateur |
| createFlight  | Créer vol             |
| updateFlight  | Modifier vol          |
| deleteFlight  | Supprimer vol         |
| createBooking | Créer réservation     |
| cancelBooking | Annuler réservation   |

---

# 8. Description des Topics Kafka

Kafka est utilisé pour la communication asynchrone entre les microservices.

## Topics Kafka

| Topic          | Producteur      | Consommateur    |
| -------------- | --------------- | --------------- |
| user-events    | User Service    | Booking Service |
| flight-events  | Flight Service  | Booking Service |
| booking-events | Booking Service | -               |

---

## 8.2 Événements publiés

### User Events

* USER_CREATED
* USER_UPDATED
* USER_DELETED

### Flight Events

* FLIGHT_CREATED
* FLIGHT_UPDATED
* FLIGHT_DELETED

### Booking Events

* BOOKING_CREATED
* BOOKING_CANCELLED

---

## 8.3 Exemple de scénario Kafka

### Suppression d’un vol

1. Flight Service supprime un vol.
2. Publication de l’événement `FLIGHT_DELETED`.
3. Booking Service consomme l’événement.
4. Toutes les réservations liées au vol sont annulées automatiquement.

---

# 9. Docker et Conteneurisation

Le projet utilise :

* Dockerfile
* Docker Compose

---

# 10. Exécution du Projet

À la racine du projet :

```bash
docker compose up --build
```

---

# 11. Voir les Containers

```bash
docker ps
```

---

# 12. Logs

Pour voir les événements en temps réel :

```bash
docker logs -f booking-service
```

```bash
docker logs -f user-service
```

```bash
docker logs -f flight-service
```

---

# 13. Arrêter le Projet

```bash
docker compose down
```
