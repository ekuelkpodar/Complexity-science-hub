# Build the static site, then serve ./out with nginx.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# data/processed/*.json is committed, so Python is not needed to build the image.
ARG NEXT_PUBLIC_SITE_URL=http://localhost:8080
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
RUN npm run build

FROM nginx:1.27-alpine
COPY --from=build /app/out /usr/share/nginx/html
RUN printf 'server {\n  listen 80;\n  root /usr/share/nginx/html;\n  error_page 404 /404.html;\n  location / { try_files $uri $uri/index.html =404; }\n}\n' > /etc/nginx/conf.d/default.conf
EXPOSE 80
