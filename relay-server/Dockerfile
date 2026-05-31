# Use the official Node.js 20 slim image as the base
# "slim" is smaller than the full image — faster to deploy on Cloud Run
FROM node:20-slim

# Set the working directory inside the container
WORKDIR /app

# Copy package.json first — Docker caches this layer
# so it only re-installs dependencies when package.json changes
COPY package.json ./

# Install production dependencies only
RUN npm install --omit=dev

# Copy the rest of the server code
COPY server.js ./

# Cloud Run sets PORT automatically — our server reads process.env.PORT
EXPOSE 8080

# Start the server
CMD ["node", "server.js"]
