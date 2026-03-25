FROM node:20-slim

# Install ffmpeg and clean cache
RUN apt-get update \
 && apt-get install -y --no-install-recommends ffmpeg \
 && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy dependency files
COPY package*.json ./

# Install production dependencies
RUN npm ci --omit=dev

# Copy application code
COPY server.js .

# Security: run container as non-root
USER node

EXPOSE 3000

CMD ["node", "server.js"]