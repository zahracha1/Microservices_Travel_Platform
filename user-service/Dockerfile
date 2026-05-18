FROM node:20-slim

# Outils pour compiler sqlite3 (binaire natif Linux)
RUN apt-get update && apt-get install -y \
    python3 make g++ \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Installer les dépendances (recompile sqlite3 pour Linux)
COPY user-service/package*.json ./
RUN npm install --omit=dev

# Copier les fichiers proto
COPY proto/ ./proto/

# Copier le code source
COPY user-service/index.js ./
COPY user-service/database.js ./

RUN mkdir -p /app/data

EXPOSE 50051
CMD ["node", "index.js"]