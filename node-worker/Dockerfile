FROM node:20-alpine3.20

WORKDIR /app

# yt-dlp (pengganti ytdl-core): butuh Python 3
RUN apk add --no-cache python3 py3-pip ffmpeg deno \
    && pip3 install --no-cache-dir --break-system-packages yt-dlp

# Copy package.json and lock file first to leverage Docker cache
COPY package.json package-lock.json* ./

# Install dependencies
RUN npm install --legacy-peer-deps

# Copy the rest of the application code
COPY . .
RUN mkdir -p src/media

# Build the application
RUN npm run build

CMD ["npm", "start"]