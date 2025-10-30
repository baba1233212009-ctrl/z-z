
# Use official Node.js LTS image
FROM node:18-alpine

# Create app directory
WORKDIR /usr/src/app

# Install app dependencies
COPY package.json package-lock.json* ./
RUN npm install --production

# Bundle app source
COPY . .

# Expose port
EXPOSE 3000

# Create data dir
RUN mkdir -p /usr/src/app/data

CMD ["node", "server.js"]
