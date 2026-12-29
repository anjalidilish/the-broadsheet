FROM ruby:3.3-slim

WORKDIR /app
COPY Gemfile server.rb ./
COPY public ./public

RUN gem install webrick rexml --no-document && mkdir -p /app/data/users

ENV PORT=10000
EXPOSE 10000

CMD ["ruby", "server.rb"]
