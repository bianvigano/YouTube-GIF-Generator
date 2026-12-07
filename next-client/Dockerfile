FROM node:14.14.0-alpine3.12

WORKDIR /app

# Copy package.json and lock file first to leverage Docker cache
COPY package.json package-lock.json* ./

# Install dependencies
RUN npm install --legacy-peer-deps

# Copy the rest of the application code
COPY . .
# NEXT_PUBLIC_* di-inline Next.js saat build — wajib dideklarasikan agar build-arg compose terpakai
ARG NEXT_PUBLIC_BASE_URL
ENV NEXT_PUBLIC_BASE_URL=${NEXT_PUBLIC_BASE_URL}

# Build the Next.js app
RUN npm run build

CMD ["npm", "start"]