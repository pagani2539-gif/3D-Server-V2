FROM node:10

# install dependencies
WORKDIR /opt/app
COPY package.json package-lock.json* ./
RUN mkdir /tmp/my-uploads
RUN npm cache clean --force && npm install
RUN npm install pm2 -g
# copy app source to image _after_ npm install so that
# application code changes don't bust the docker cache of npm install step
COPY . /opt/app
RUN npm run postinstall
# CMD [ "npm", "run", "start" ]
CMD ["pm2-runtime", "./dist/server.js"]

# docker-compose -f "docker-compose.yml" up -d --build
# docker-compose down && docker-compose build && docker-compose up
# docker-compose build && docker-compose up
# docker-compose up
# docker-compose down

# docker commit parking-service anusondd/parking-service:latest
# docker push  anusondd/parking-service:latest


# docker run --rm -d -e MONGO_INITDB_ROOT_USERNAME=root -e MONGO_INITDB_ROOT_PASSWORD=example  -p 27017:27017/tcp mongo:latest