FROM node:20-slim

WORKDIR /app

COPY api-gateway/package*.json ./
RUN npm install --omit=dev

COPY proto/ ./proto/

COPY api-gateway/index.js ./
COPY api-gateway/schema.gql ./
COPY api-gateway/resolvers.js ./
COPY api-gateway/grpcClients.js ./

EXPOSE 3000
CMD ["node", "index.js"]