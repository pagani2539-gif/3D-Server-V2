# web-node-service

Docker
# docker-compose down && docker-compose build && docker-compose up
# docker-compose build && docker-compose up
# docker-compose up
# docker-compose down

MongoDB
#  ----- mongodb-tools -----
#  mongorestore --host 127.0.0.1:27017 -u root -p example --authenticationDatabase admin --db center ./dump/center
#  mongodump --host 127.0.0.1:27017 -u root -p example --authenticationDatabase admin --db center

# script
# mongoimport --host 127.0.0.1:27017 -u root -p example --authenticationDatabase admin --db center -c users --file ./dump/center/users.metadata.json
# mongoexport --host 127.0.0.1:27017 -u root -p example --authenticationDatabase admin --db center --collection users --out ./dump/center/users.json


# ----- manual -----
# mongodump --archive=/data/db/backup.gz  --gzip --db center -u root -p example --authenticationDatabase admin
# mongorestore --archive=/data/db/backup.gz --gzip --db center -u root -p example --authenticationDatabase admin

HEROKU
# ---- test ----
# heroku local web 

# ---- deploy ----
# git add .
# git commit -m "reless<version>"
# git push heroku master
# heroku logs 
# heroku open

PM2
# npm install pm2 -g
# npm install pm2-windows-startup -g
# pm2-startup install
# pm2 start pm2.yaml
# pm2 monit
# pm2 save pm2.yaml
# reboot
# pm2 ls