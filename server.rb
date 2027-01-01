#!/usr/bin/env ruby
# frozen_string_literal: true

require 'webrick'
require 'net/http'
require 'uri'
require 'rexml/document'
require 'json'
require 'time'
require 'cgi'
require 'fileutils'
require 'socket'
require 'openssl'
require 'securerandom'
require 'digest'
require 'set'
require 'zlib'
require 'stringio'

PORT = (ENV['PORT'] || 3456).to_i
ROOT_DIR = File.expand_path(__dir__)
PUBLIC_DIR = File.join(ROOT_DIR, 'public')
DATA_DIR = ENV['DATA_DIR'] || File.join(ROOT_DIR, 'data')
USERS_DIR = File.join(DATA_DIR, 'users')
PROFILES_DIR = File.join(DATA_DIR, 'profiles')
STATE_FILE = File.join(DATA_DIR, 'state.json')
CACHE_FILE = File.join(DATA_DIR, 'feed_cache.json')
SESSIONS_FILE = File.join(DATA_DIR, 'sessions.json')
OTPS_FILE = File.join(DATA_DIR, 'otps.json')
CACHE_TTL_SECONDS = 600 # 10 minutes
SESSION_TTL_SECONDS = 60 * 60 * 24 * 30 # 30 days
OTP_TTL_SECONDS = 60 * 10 # 10 minutes

FileUtils.mkdir_p(DATA_DIR)
FileUtils.mkdir_p(USERS_DIR)
FileUtils.mkdir_p(PROFILES_DIR)

SOURCES = {
  'hindu' => { key: 'hindu', name: 'The Hindu',          short: 'TH',   priority: 1 },
  'ie'    => { key: 'ie',    name: 'The Indian Express', short: 'IE',   priority: 2 },
  'ndtv'  => { key: 'ndtv',  name: 'NDTV',               short: 'NDTV', priority: 3 },
  'toi'   => { key: 'toi',   name: 'Times of India',     short: 'TOI',  priority: 4 }
}.freeze

FEEDS = [
  # --- THE HINDU (Primary Trusted Broadsheet) ---
  { source: 'hindu', key: 'frontpage',     label: 'Front Page',          url: 'https://www.thehindu.com/feeder/default.rss',                                        front_page: true,  max: 45 },
  { source: 'hindu', key: 'national',      label: 'India',               url: 'https://www.thehindu.com/news/national/feeder/default.rss',                          front_page: false, max: 40 },
  { source: 'hindu', key: 'international', label: 'World',               url: 'https://www.thehindu.com/news/international/feeder/default.rss',                     front_page: false, max: 40 },
  { source: 'hindu', key: 'business',      label: 'Business',            url: 'https://www.thehindu.com/business/feeder/default.rss',                               front_page: false, max: 35 },
  { source: 'hindu', key: 'scitech',       label: 'Science & Tech',      url: 'https://www.thehindu.com/sci-tech/feeder/default.rss',                               front_page: false, max: 35 },
  { source: 'hindu', key: 'opinion',       label: 'Opinion & Editorial', url: 'https://www.thehindu.com/opinion/feeder/default.rss',                                front_page: false, max: 35 },
  { source: 'hindu', key: 'sport',         label: 'Sport',               url: 'https://www.thehindu.com/sport/feeder/default.rss',                                  front_page: false, max: 35 },
  { source: 'hindu', key: 'entertainment', label: 'Entertainment',       url: 'https://www.thehindu.com/entertainment/feeder/default.rss',                          front_page: false, max: 35 },
  { source: 'hindu', key: 'lifestyle',     label: 'Life & Culture',      url: 'https://www.thehindu.com/life-and-style/feeder/default.rss',                         front_page: false, max: 30 },
  { source: 'hindu', key: 'environment',   label: 'Environment',         url: 'https://www.thehindu.com/sci-tech/energy-and-environment/feeder/default.rss',        front_page: false, max: 30 },

  # --- THE INDIAN EXPRESS (Investigative & Explained) ---
  { source: 'ie',    key: 'frontpage',     label: 'Top Stories',         url: 'https://indianexpress.com/feed/',                                                    front_page: true,  max: 30 },
  { source: 'ie',    key: 'national',      label: 'India',               url: 'https://indianexpress.com/section/india/feed/',                                      front_page: false, max: 25 },
  { source: 'ie',    key: 'international', label: 'World',               url: 'https://indianexpress.com/section/world/feed/',                                      front_page: false, max: 25 },
  { source: 'ie',    key: 'business',      label: 'Business',            url: 'https://indianexpress.com/section/business/feed/',                                   front_page: false, max: 25 },
  { source: 'ie',    key: 'scitech',       label: 'Science & Tech',      url: 'https://indianexpress.com/section/technology/feed/',                                 front_page: false, max: 25 },
  { source: 'ie',    key: 'opinion',       label: 'Opinion & Editorial', url: 'https://indianexpress.com/section/opinion/feed/',                                    front_page: false, max: 25 },
  { source: 'ie',    key: 'sport',         label: 'Sport',               url: 'https://indianexpress.com/section/sports/feed/',                                     front_page: false, max: 25 },
  { source: 'ie',    key: 'entertainment', label: 'Entertainment',       url: 'https://indianexpress.com/section/entertainment/feed/',                              front_page: false, max: 25 },

  # --- NDTV (Fast, Reliable News Desk) ---
  { source: 'ndtv',  key: 'frontpage',     label: 'Top Stories',         url: 'https://feeds.feedburner.com/ndtvnews-top-stories',                                  front_page: true,  max: 25 },
  { source: 'ndtv',  key: 'national',      label: 'India',               url: 'https://feeds.feedburner.com/ndtvnews-india-news',                                   front_page: false, max: 20 },
  { source: 'ndtv',  key: 'international', label: 'World',               url: 'https://feeds.feedburner.com/ndtvnews-world-news',                                   front_page: false, max: 20 },
  { source: 'ndtv',  key: 'business',      label: 'Business',            url: 'https://feeds.feedburner.com/ndtvprofit-latest',                                     front_page: false, max: 20 },
  { source: 'ndtv',  key: 'scitech',       label: 'Science & Tech',      url: 'https://feeds.feedburner.com/gadgets360-latest',                                     front_page: false, max: 25 },
  { source: 'ndtv',  key: 'sport',         label: 'Sport',               url: 'https://feeds.feedburner.com/ndtvsports-latest',                                     front_page: false, max: 20 },
  { source: 'ndtv',  key: 'entertainment', label: 'Entertainment',       url: 'https://feeds.feedburner.com/ndtvmovies-latest',                                     front_page: false, max: 25 },

  # --- TIMES OF INDIA (Broad National & Lifestyle) ---
  { source: 'toi',   key: 'frontpage',     label: 'Top Stories',         url: 'https://timesofindia.indiatimes.com/rssfeedstopstories.cms',                         front_page: true,  max: 30 },
  { source: 'toi',   key: 'national',      label: 'India',               url: 'https://timesofindia.indiatimes.com/rssfeeds/-2128936835.cms',                       front_page: false, max: 20 },
  { source: 'toi',   key: 'international', label: 'World',               url: 'https://timesofindia.indiatimes.com/rssfeeds/296589292.cms',                         front_page: false, max: 20 },
  { source: 'toi',   key: 'business',      label: 'Business',            url: 'https://timesofindia.indiatimes.com/rssfeeds/1898055.cms',                           front_page: false, max: 20 },
  { source: 'toi',   key: 'scitech',       label: 'Science & Tech',      url: 'https://timesofindia.indiatimes.com/rssfeeds/66949542.cms',                          front_page: false, max: 20 },
  { source: 'toi',   key: 'sport',         label: 'Sport',               url: 'https://timesofindia.indiatimes.com/rssfeeds/4719148.cms',                           front_page: false, max: 20 },
  { source: 'toi',   key: 'entertainment', label: 'Entertainment',       url: 'https://timesofindia.indiatimes.com/rssfeeds/1081479906.cms',                        front_page: false, max: 20 },
  { source: 'toi',   key: 'environment',   label: 'Environment',         url: 'https://timesofindia.indiatimes.com/rssfeeds/2647163.cms',                           front_page: false, max: 20 },
  { source: 'toi',   key: 'lifestyle',     label: 'Life & Culture',      url: 'https://timesofindia.indiatimes.com/rssfeeds/2886704.cms',                           front_page: false, max: 20 }
].freeze

SECTION_LABELS = {
  'national'      => 'India',
  'international' => 'World',
  'business'      => 'Business',
  'scitech'       => 'Science & Tech',
  'opinion'       => 'Opinion & Editorial',
  'sport'         => 'Sport',
  'entertainment' => 'Entertainment',
  'lifestyle'     => 'Life & Culture',
  'environment'   => 'Environment'
}.freeze

DEDUP_STOPWORDS = Set.new(%w[
  the and for with that this from into over after amid under about against between during before while
  where when what which their there these those have has had will would could should being been were
  they them says said say tells told calls called urges urged seeks sought asks asked wants needs makes
  made takes took gives gave gets got goes went comes came sees seen shows held hold sets new more most
  some many much very just only also even still back down away near here than then first last next year
  years month months week weeks today live updates update report reports news watch explained video
  chief minister leader leaders officials government govt state city high major likely plan plans move
  case two three four five crore lakh days day time not but are was its his her our you your all out off
  now how why who may can did does one per amid over says india indian
]).freeze

ALLOWED_ARTICLE_HOSTS = %w[
  thehindu.com
  indianexpress.com
  ndtv.com
  ndtvprofit.com
  gadgets360.com
  timesofindia.indiatimes.com
].freeze

def clean_text(raw)
  return '' if raw.nil?
  text = raw.to_s.dup
  text.force_encoding('UTF-8')
  text = text.encode('UTF-8', invalid: :replace, undef: :replace, replace: '')
  text.gsub!(/<[^>]+>/, ' ')
  text = CGI.unescapeHTML(text)
  text.gsub!(/\u00A0/, ' ')
  text.gsub!(/[\u200B-\u200D\u2060\uFEFF]/, '')
  text.gsub!(/\s+/, ' ')
  text.strip
end

def infer_section(url, feed_key)
  return feed_key unless feed_key == 'frontpage'
  u = url.to_s.downcase
  return 'environment' if u.include?('environment') || u.include?('climate') || u.include?('wildlife')
  return 'international' if u.include?('/international/') || u.include?('/world/')
  return 'business' if u.include?('/business/') || u.include?('/economy/') || u.include?('/markets/')
  return 'scitech' if u.include?('/sci-tech/') || u.include?('/technology/') || u.include?('/science/') || u.include?('/tech/')
  return 'opinion' if u.include?('/opinion/') || u.include?('/editorial/') || u.include?('/blogs/')
  return 'sport' if u.include?('/sport/') || u.include?('/sports/') || u.include?('/cricket/')
  return 'entertainment' if u.include?('/entertainment/') || u.include?('/movies/') || u.include?('/tv/')
  return 'lifestyle' if u.include?('/life-and-style/') || u.include?('/lifestyle/') || u.include?('/society/') || u.include?('/books/')
  'national'
end

def fetch_url(url_str, limit = 4, browser_ua: false)
  raise 'Too many redirects' if limit <= 0
  uri = URI.parse(url_str)
  http = Net::HTTP.new(uri.host, uri.port)
  http.use_ssl = (uri.scheme == 'https')
  http.verify_mode = OpenSSL::SSL::VERIFY_PEER
  http.open_timeout = browser_ua ? 7 : 4
  http.read_timeout = browser_ua ? 9 : 5

  request = Net::HTTP::Get.new(uri.request_uri)
  request['User-Agent'] = browser_ua ?
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' :
    'BroadsheetPersonalReader/2.0 (+https://broadsheet.app)'
  request['Accept'] = browser_ua ?
    'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' :
    'application/rss+xml, application/xml, text/xml, text/html, */*'
  request['Accept-Language'] = 'en-IN,en;q=0.9'

  response = http.request(request)
  case response
  when Net::HTTPSuccess
    response.body
  when Net::HTTPRedirection
    location = response['location']
    new_url = URI.join(url_str, location).to_s
    fetch_url(new_url, limit - 1, browser_ua: browser_ua)
  else
    raise "HTTP #{response.code} for #{url_str}"
  end
end

def extract_img_from_html_snippet(raw_html)
  return nil if raw_html.nil? || raw_html.empty?
  m = raw_html.to_s.match(/<img[^>]+src=["']([^"']+)["']/i)
  m ? clean_text(m[1]) : nil
end

def parse_rss(xml_body, feed)
  doc = REXML::Document.new(xml_body)
  source_meta = SOURCES[feed[:source]] || SOURCES['hindu']
  items = []
  idx = 0
  max_items = feed[:max] || 40

  doc.elements.each('rss/channel/item') do |item|
    break if items.length >= max_items
    idx += 1
    title = clean_text(item.elements['title']&.text)
    link = clean_text(item.elements['link']&.text)
    next if title.empty? || link.empty?

    raw_desc = item.elements['description']&.text.to_s
    summary = clean_text(raw_desc)
    # Strip boilerplate "Read more on..." if any
    summary = '' if summary.length < 12

    guid = clean_text(item.elements['guid']&.text)
    guid = link if guid.empty?
    stable_id = "#{source_meta[:key]}:#{Digest::SHA1.hexdigest(guid)[0, 14]}"

    category = clean_text(item.elements['category']&.text)
    if category.empty?
      # Check Deccan Herald media:keywords first tag
      item.elements.each do |el|
        if el.name == 'keywords' && !el.text.to_s.strip.empty?
          first_kw = el.text.to_s.split(',').first.to_s.strip
          category = clean_text(first_kw) unless first_kw.empty?
          break
        end
      end
    end

    pub_raw = clean_text(item.elements['pubDate']&.text)
    pub_iso = nil
    pub_ts = 0
    unless pub_raw.empty?
      begin
        parsed_time = Time.rfc2822(pub_raw)
        pub_iso = parsed_time.iso8601
        pub_ts = parsed_time.to_i
      rescue StandardError
        begin
          parsed_time = Time.parse(pub_raw)
          pub_iso = parsed_time.iso8601
          pub_ts = parsed_time.to_i
        rescue StandardError
          pub_iso = nil
        end
      end
    end

    image = nil
    item.elements.each do |el|
      if el.name == 'content' && el.attributes['url']
        image = clean_text(el.attributes['url'])
        break
      elsif el.name == 'enclosure' && el.attributes['url'] && (el.attributes['type'].to_s.empty? || el.attributes['type'].to_s.start_with?('image'))
        image ||= clean_text(el.attributes['url'])
      elsif el.name == 'thumbnail' && el.attributes['url']
        image ||= clean_text(el.attributes['url'])
      end
    end
    image ||= extract_img_from_html_snippet(raw_desc)
    # Upgrade tiny TOI thumbnail URLs if present
    image = nil if image.to_s.include?('photo/1191') || image.to_s.empty?

    section = infer_section(link, feed[:key])
    is_live = !!(title =~ /\bLIVE\b/i)

    items << {
      id: stable_id,
      rawGuid: guid,
      title: title,
      summary: summary,
      url: link,
      source: source_meta[:name],
      sourceKey: source_meta[:key],
      sourceShort: source_meta[:short],
      sourcePriority: source_meta[:priority],
      section: section,
      sectionLabel: SECTION_LABELS[section] || 'India',
      category: category.empty? ? (SECTION_LABELS[section] || 'News') : category,
      image: image,
      publishedAt: pub_iso,
      publishedTs: pub_ts,
      isFrontPage: feed[:front_page],
      frontPageRank: feed[:front_page] ? idx : nil,
      isBreaking: is_live || (feed[:front_page] && idx <= 6)
    }
  end

  items
end

# --- SMART CROSS-PAPER STORY DEDUPLICATION & CLUSTERING ---
def story_tokens(title)
  t = title.to_s.downcase
  t.gsub!(/\bu\.s\.a?\.?\b/, 'us')
  t.gsub!(/\bu\.k\.?\b/, 'uk')
  t.gsub!(/\bbangalore\b/, 'bengaluru')
  t.gsub!(/\btrivandrum\b/, 'thiruvananthapuram')
  t.gsub!(/\brs\.?\s*/, 'rs')
  t.gsub!(/['’]s\b/, '')
  t.gsub!(/[^a-z0-9\s]/, ' ')

  tokens = Set.new
  t.split(/\s+/).each do |w|
    next if w.length < 3 || DEDUP_STOPWORDS.include?(w)
    # Lightweight suffix trim so "strikes"/"strike", "warns"/"warning", "attacks"/"attack" match
    stem = w.length >= 5 ? w.sub(/(?:ing|ed|es|s)\z/, '') : w
    tokens.add(stem) unless stem.length < 3 || DEDUP_STOPWORDS.include?(stem)
  end
  tokens
end

def stories_overlap?(tok_a, tok_b, ts_a, ts_b)
  return false if tok_a.empty? || tok_b.empty?
  # Only cluster stories within 40 hours of each other
  return false if ts_a > 0 && ts_b > 0 && (ts_a - ts_b).abs > 40 * 3600

  shared = (tok_a & tok_b).size
  return false if shared < 2

  min_len = [tok_a.size, tok_b.size].min
  union_len = (tok_a | tok_b).size
  overlap = shared.to_f / min_len
  jaccard = shared.to_f / union_len

  # Strong match: either >= 3 shared significant stems with high overlap/jaccard,
  # or very short headlines sharing >= 2 stems with >= 65% overlap
  (shared >= 3 && (overlap >= 0.50 || jaccard >= 0.34)) || (shared >= 2 && overlap >= 0.66 && min_len <= 4)
end

def deduplicate_and_cluster(articles)
  # Sort so preferred sources (The Hindu -> Deccan Herald -> TOI) and richer/fresher items lead clusters
  ordered = articles.sort_by do |a|
    [
      a[:sourcePriority] || 9,
      a[:summary].to_s.empty? ? 1 : 0,
      -(a[:publishedTs].to_i)
    ]
  end

  clusters = [] # each: { lead:, tokens:, ts:, variants: [] }

  ordered.each do |art|
    toks = story_tokens(art[:title])
    matched = nil

    clusters.each do |c|
      if stories_overlap?(toks, c[:tokens], art[:publishedTs].to_i, c[:ts])
        matched = c
        break
      end
    end

    if matched
      # Merge duplicate story into existing cluster
      lead = matched[:lead]
      # Upgrade lead metadata if missing image/summary or front-page status
      lead[:summary] = art[:summary] if lead[:summary].to_s.empty? && !art[:summary].to_s.empty?
      lead[:image] = art[:image] if lead[:image].nil? && !art[:image].nil?
      if art[:isFrontPage]
        lead[:isFrontPage] = true
        lead[:frontPageRank] = [lead[:frontPageRank], art[:frontPageRank]].compact.min
      end
      lead[:isBreaking] ||= art[:isBreaking]

      # Record alternative paper coverage if from a different newspaper
      unless matched[:variants].any? { |v| v[:sourceKey] == art[:sourceKey] } || lead[:sourceKey] == art[:sourceKey]
        matched[:variants] << {
          source: art[:source],
          sourceKey: art[:sourceKey],
          sourceShort: art[:sourceShort],
          title: art[:title],
          summary: art[:summary],
          url: art[:url],
          image: art[:image]
        }
      end
    else
      clusters << {
        lead: art,
        tokens: toks,
        ts: art[:publishedTs].to_i,
        variants: []
      }
    end
  end

  deduped_count = articles.length - clusters.length

  final_articles = clusters.map do |c|
    lead = c[:lead]
    also = c[:variants]
    all_sources = ([lead[:sourceKey]] + also.map { |v| v[:sourceKey] }).uniq
    coverage_count = all_sources.length
    # Multi-paper corroborated stories are genuinely Hot News!
    lead[:isBreaking] = true if coverage_count >= 2 && lead[:isFrontPage]
    lead.merge(
      alsoCoveredBy: also,
      allSources: all_sources,
      coverageCount: coverage_count
    )
  end

  final_articles.sort_by! { |a| -a[:publishedTs].to_i }
  [final_articles, deduped_count]
end

class FeedService
  def initialize
    @mutex = Mutex.new
    @refreshing = false
    @cache = load_disk_cache
  end

  def load_disk_cache
    return nil unless File.exist?(CACHE_FILE)
    data = JSON.parse(File.read(CACHE_FILE))
    data if data.is_a?(Hash) && data['articles'].is_a?(Array) && data['version'] == 3
  rescue StandardError
    nil
  end

  def save_disk_cache(payload)
    tmp = "#{CACHE_FILE}.tmp"
    File.write(tmp, JSON.pretty_generate(payload))
    File.rename(tmp, CACHE_FILE)
  rescue StandardError => e
    warn "[FeedService] Failed writing cache: #{e.message}"
  end

  def fetch_feed_subset(feed_list)
    errors = []
    threads = feed_list.map do |feed|
      Thread.new do
        begin
          xml = fetch_url(feed[:url])
          parsed = parse_rss(xml, feed)
          { feed: "#{feed[:source]}:#{feed[:key]}", items: parsed, error: nil }
        rescue StandardError => e
          { feed: "#{feed[:source]}:#{feed[:key]}", items: [], error: "#{feed[:source]}/#{feed[:label]}: #{e.message}" }
        end
      end
    end

    by_id = {}
    threads.each do |t|
      res = t.value
      if res[:error]
        errors << res[:error]
      else
        res[:items].each do |art|
          id = art[:id]
          if by_id.key?(id)
            existing = by_id[id]
            if art[:isFrontPage]
              existing[:isFrontPage] = true
              existing[:frontPageRank] = [existing[:frontPageRank], art[:frontPageRank]].compact.min
              existing[:isBreaking] ||= art[:isBreaking]
            end
            if !art[:isFrontPage] && existing[:isFrontPage]
              existing[:section] = art[:section]
              existing[:sectionLabel] = art[:sectionLabel]
            end
            existing[:summary] = art[:summary] if existing[:summary].to_s.empty? && !art[:summary].to_s.empty?
            existing[:image] = art[:image] if existing[:image].nil? && !art[:image].nil?
          else
            by_id[id] = art
          end
        end
      end
    end

    raw_articles = by_id.values
    articles, duplicates_merged = deduplicate_and_cluster(raw_articles)
    source_counts = Hash.new(0)
    articles.each { |a| source_counts[a[:sourceKey]] += 1 }

    {
      'version' => 3,
      'fetchedAt' => Time.now.iso8601,
      'fetchedAtTs' => Time.now.to_i,
      'sources' => SOURCES,
      'sourceCounts' => source_counts,
      'sections' => SECTION_LABELS,
      'count' => articles.length,
      'duplicatesMerged' => duplicates_merged,
      'errors' => errors,
      'articles' => articles
    }
  end

  def prewarm_async!
    Thread.new do
      begin
        # Pass 1: Fast Front-Page feeds (~1.5s) so the very first user gets stories immediately!
        front_feeds = FEEDS.select { |f| f[:front_page] }
        fast_payload = fetch_feed_subset(front_feeds)
        @mutex.synchronize do
          @cache = fast_payload if (@cache.nil? || @cache['articles'].empty?) && !fast_payload['articles'].empty?
        end
        # Pass 2: Full 34-feed multi-section edition in background
        full_payload = fetch_feed_subset(FEEDS)
        @mutex.synchronize do
          unless full_payload['articles'].empty?
            @cache = full_payload
            save_disk_cache(full_payload)
          end
        end
      rescue StandardError => e
        warn "[FeedService] Prewarm error: #{e.message}"
      end
    end
  end

  def trigger_background_refresh
    should_run = false
    @mutex.synchronize do
      unless @refreshing
        @refreshing = true
        should_run = true
      end
    end
    return unless should_run

    Thread.new do
      begin
        full_payload = fetch_feed_subset(FEEDS)
        @mutex.synchronize do
          unless full_payload['articles'].empty?
            @cache = full_payload
            save_disk_cache(full_payload)
          end
        end
      rescue StandardError => e
        warn "[FeedService] Background refresh error: #{e.message}"
      ensure
        @mutex.synchronize { @refreshing = false }
      end
    end
  end

  def get_feeds(force: false)
    cached_copy = nil
    stale_cache = false

    @mutex.synchronize do
      if @cache && !@cache['articles'].empty?
        age = Time.now.to_i - @cache['fetchedAtTs'].to_i
        if !force
          cached_copy = @cache
          stale_cache = age >= CACHE_TTL_SECONDS
        end
      end
    end

    # Stale-while-revalidate: ALWAYS return cached stories instantly, refresh quietly in background if > 10m old!
    if cached_copy
      trigger_background_refresh if stale_cache
      return cached_copy.merge('cached' => true)
    end

    # Cold start with zero cache yet: grab fast Front-Page feeds (~1.5s) first, then kick off full crawl in background!
    unless force
      fast_payload = fetch_feed_subset(FEEDS.select { |f| f[:front_page] })
      unless fast_payload['articles'].empty?
        @mutex.synchronize { @cache = fast_payload }
        trigger_background_refresh
        return fast_payload.merge('cached' => false, 'fastPass' => true)
      end
    end

    full_payload = fetch_feed_subset(FEEDS)
    if full_payload['articles'].empty? && @cache && !@cache['articles'].empty?
      return @cache.merge('cached' => true, 'stale' => true, 'errors' => full_payload['errors'])
    end

    @mutex.synchronize do
      @cache = full_payload
      save_disk_cache(full_payload) unless full_payload['articles'].empty?
    end

    full_payload.merge('cached' => false)
  end
end

# --- MULTI-SOURCE AD-FREE ARTICLE EXTRACTOR ---
def allowed_article_host?(host)
  h = host.to_s.downcase
  ALLOWED_ARTICLE_HOSTS.any? { |allowed| h == allowed || h.end_with?(".#{allowed}") }
end

def extract_article_data(html, url_str)
  html = html.dup
  html.force_encoding('UTF-8')
  html = html.encode('UTF-8', invalid: :replace, undef: :replace, replace: '')

  news_ld = nil
  author_name = nil
  image_url = nil
  image_caption = nil

  html.scan(/<script[^>]*type=["']application\/ld\+json["'][^>]*>(.*?)<\/script>/mi) do |match|
    raw_json = match[0].to_s.strip
    next if raw_json.empty?
    begin
      parsed = JSON.parse(raw_json)
      objs = parsed.is_a?(Array) ? parsed : [parsed]
      objs.each do |obj|
        next unless obj.is_a?(Hash)
        type = obj['@type'].to_s
        if type.include?('NewsArticle') || type == 'Article' || type == 'ReportageNewsArticle' || type == 'OpinionNewsArticle'
          news_ld ||= obj
        elsif type == 'Person' && obj['name']
          author_name ||= clean_text(obj['name'])
        elsif type == 'ImageObject' && obj['url']
          image_url ||= clean_text(obj['url'])
          image_caption ||= clean_text(obj['caption']) if obj['caption']
        end
      end
    rescue StandardError
      next
    end
  end

  paragraphs = []
  host = URI.parse(url_str).host.to_s.downcase

  if host.include?('thehindu.com')
    body_match = html.match(/<div[^>]*class=["'][^"']*articlebodycontent[^"']*["'][^>]*>(.*?)<div[^>]*class=["'][^"']*(?:related-topics|comments-shares|article-topics|story-tags|published-time)[^"']*["']/mi)
    body_chunk = body_match ? body_match[1] : ''
    body_chunk.scan(/<p(?:\s[^>]*)?>(.*?)<\/p>/mi) do |m|
      raw_p = m[0].to_s
      next if raw_p =~ /class=["'][^"']*(?:caption|copyright|related|promo|publish|author|comments)/i
      text = clean_text(raw_p)
      next if text.length < 28
      next if text.include?('Photo Credit:') || text.include?('| Photo')
      next if text =~ /^(?:Published|Updated|Read more|ALSO READ|Also read|Follow us|Comments have to be|Get the latest|Sign up for|Terms of Use|Copyright)/i
      paragraphs << text unless paragraphs.include?(text)
    end
  elsif host.include?('indianexpress.com')
    body_match = html.match(/<div[^>]*class=["'][^"']*(?:story_details|full-details)[^"']*["'][^>]*>(.*?)<div[^>]*class=["'][^"']*(?:ie_custom_boundary|story-tags|more-from|append_social)[^"']*["']/mi)
    body_chunk = body_match ? body_match[1] : ''
    body_chunk.scan(/<p(?:\s[^>]*)?>(.*?)<\/p>/mi) do |m|
      text = clean_text(m[0])
      next if text.length < 28
      next if text =~ /^(?:Also Read|Read More|Follow us|Click here|Download|Subscribe|Story continues|Advertisement|Express News Service)/i
      paragraphs << text unless paragraphs.include?(text)
    end
  elsif host.include?('ndtv.com') || host.include?('ndtvprofit.com') || host.include?('gadgets360.com')
    body_match = html.match(/<div[^>]*class=["'][^"']*(?:sp-cn|story__content|Art-exp_wr|content_text)[^"']*["'][^>]*>(.*?)<div[^>]*class=["'][^"']*(?:jiosaavn|taboola|footer|related-news|tags_wrp|ins_storybody_end)[^"']*["']/mi)
    body_chunk = body_match ? body_match[1] : ''
    body_chunk.scan(/<p(?:\s[^>]*)?>(.*?)<\/p>/mi) do |m|
      text = clean_text(m[0])
      next if text.length < 28
      next if text =~ /^(?:Also Read|Promoted|Track Latest|Follow us|NDTV|Advertisement|Listen to the latest songs)/i
      paragraphs << text unless paragraphs.include?(text)
    end
  elsif host.include?('timesofindia.indiatimes.com')
    body_match = html.match(/<div[^>]*class=["'][^"']*(?:_s30J|Normal)[^"']*["'][^>]*>(.*?)<\/div>/mi)
    if body_match
      raw_chunk = body_match[1].to_s
      raw_chunk.gsub!(/<div[^>]*>.*?<\/div>/mi, "\n")
      raw_chunk.gsub!(/<br\s*\/?>/i, "\n")
      raw_chunk.split(/\n+/).each do |seg|
        text = clean_text(seg)
        next if text.length < 30
        next if text =~ /^(?:ALSO READ|Read also|Follow us|Download|Subscribe|Stay updated|End of Article)/i
        paragraphs << text unless paragraphs.include?(text)
      end
    end
  end

  # Universal fallback to verbatim NewsArticle JSON-LD articleBody
  if paragraphs.length < 2 && news_ld && news_ld['articleBody'].to_s.length > 80
    body_text = clean_text(news_ld['articleBody'])
    sentences = body_text.scan(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/).map(&:strip).reject(&:empty?)
    paragraphs = []
    sentences.each_slice(3) { |slice| paragraphs << slice.join(' ') }
  end

  is_paywalled = false
  if news_ld && news_ld.key?('isAccessibleForFree')
    val = news_ld['isAccessibleForFree']
    is_paywalled = (val == false || val.to_s.downcase == 'false')
  end

  if !author_name && news_ld && news_ld['author']
    a = news_ld['author']
    a = a.first if a.is_a?(Array)
    author_name = clean_text(a['name']) if a.is_a?(Hash) && a['name']
  end

  if !image_url && news_ld && news_ld['image']
    img = news_ld['image']
    img = img.first if img.is_a?(Array)
    image_url = img.is_a?(Hash) ? clean_text(img['url']) : clean_text(img)
  end

  word_count = paragraphs.join(' ').split(/\s+/).size
  read_minutes = [1, (word_count / 210.0).ceil].max

  {
    ok: true,
    url: url_str,
    title: clean_text(news_ld&.dig('headline')),
    description: clean_text(news_ld&.dig('description')),
    author: author_name,
    publishedAt: news_ld&.dig('datePublished'),
    image: image_url,
    imageCaption: image_caption,
    paragraphs: paragraphs,
    wordCount: word_count,
    readMinutes: read_minutes,
    isPaywalled: is_paywalled
  }
end

# --- ADAPTIVE ELI5 SUMMARIZER (5-6 sentences for standard stories, 7-9 for deep reports) ---
ELI5_GLOSSARY = {
  'extradition'      => 'sending a wanted person back to another country to face trial',
  'bilateral'        => 'between two countries',
  'multilateral'     => 'involving many countries together',
  'sovereignty'      => 'a country’s independent control over its own land and rules',
  'inflation'        => 'everyday prices rising over time',
  'repo rate'        => 'the main interest rate the RBI charges banks',
  'fiscal deficit'   => 'the gap when a government spends more than it earns',
  'monetary policy'  => 'central bank rules on interest rates and money supply',
  'electoral roll'   => 'the official list of eligible voters',
  'sanctions'        => 'trade or financial penalties placed on a country',
  'tariff'           => 'an extra tax charged on imported goods',
  'tariffs'          => 'extra taxes charged on imported goods',
  'ordinance'        => 'a temporary law passed directly by the government without waiting for Parliament',
  'amendment'        => 'an official change made to an existing law',
  'litigation'       => 'an ongoing court battle',
  'contempt'         => 'disobeying a court’s official order',
  'jurisdiction'     => 'the area or issues a court or agency has legal power over',
  'post-quantum'     => 'next-generation encryption built to stay safe even against future quantum computers',
  'vulnerability'    => 'a security weak spot hackers could exploit',
  'cyberattack'      => 'a digital attack on computers or networks',
  'geopolitical'     => 'about how countries compete and negotiate for global power',
  'coalition'        => 'a group of political parties teaming up together',
  'resolution'       => 'an official formal statement or decision voted on by a group',
  'gdp'              => 'the total value of everything a country produces in a year',
  'ndrf'             => 'India’s National Disaster Response Force / disaster relief fund',
  'sebi'             => 'India’s stock market watchdog',
  'rbi'              => 'India’s central bank (Reserve Bank of India)',
  'cert-in'          => 'India’s official government cybersecurity agency',
  'drdo'             => 'India’s Defence Research and Development Organisation',
  'isro'             => 'India’s space agency',
  'subsidy'          => 'money the government pays to keep prices lower for people',
  'disinvestment'    => 'the government selling part of its ownership in a public company',
  'referendum'       => 'a direct public vote on a single big question',
  'ceasefire'        => 'a temporary agreement to stop fighting',
  'deterrence'       => 'warning someone off from attacking by showing strong consequences',
  'transshipment'    => 'moving cargo from one ship to another at a major hub port',
  'emissions'        => 'gases released into the air that warm the planet',
  'biodiversity'     => 'the rich variety of plants, animals, and ecosystems in nature',
  'benchmark'        => 'a standard reference point used for comparison',
  'volatility'       => 'sharp, unpredictable ups and downs in prices',
  'liquidity'        => 'how easily cash is available to spend or lend',
  'moratorium'       => 'an official temporary pause on an activity'
}.freeze

def clean_eli5_sentence(sent)
  s = sent.to_s.dup
  # Remove stiff newsroom datelines & wire prefixes
  s.sub!(/\A(?:[A-Z][A-Za-z.\s]{1,28})\s*:\s+/, '')
  s.sub!(/\A(?:NEW DELHI|MUMBAI|CHENNAI|BENGALURU|HYDERABAD|KOLKATA|WASHINGTON|LONDON|DHAKA)\b[,\s:-]*/i, '')
  s.gsub!(/\s*\((?:PTI|ANI|AFP|AP|Reuters|IANS)\)\s*/i, ' ')
  s.gsub!(/\bon\s+(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)\s*\([A-Z][a-z]+\s+\d{1,2},?\s*\d{4}\)/i, '')
  s.gsub!(/\s*\([A-Z][a-z]+\s+\d{1,2},?\s*\d{4}\)/, '')
  # Gentle plain-English word swaps (only clear formal->simple verbs/connectors)
  s.gsub!(/\bsubsequently\b/i, 'later')
  s.gsub!(/\bcommenced\b/i, 'started')
  s.gsub!(/\bapproximately\b/i, 'about')
  s.gsub!(/\butilise\b|\butilize\b/i, 'use')
  s.gsub!(/\bfacilitate\b/i, 'help make easier')
  s.gsub!(/\bconsequently\b/i, 'as a result')
  s.gsub!(/\bnevertheless\b/i, 'still')
  s.gsub!(/\bnotwithstanding\b/i, 'despite')
  s.gsub!(/\baforementioned\b/i, 'earlier-mentioned')
  s.gsub!(/\bendeavour\b|\bendeavor\b/i, 'effort')
  s.gsub!(/\bpromulgated\b/i, 'officially issued')
  s.gsub!(/\breiterated\b/i, 'repeated')
  s.gsub!(/\bexpressed concern over\b/i, 'worried about')
  s.gsub!(/\bin the wake of\b/i, 'right after')
  s.gsub!(/\bin order to\b/i, 'to')
  s.gsub!(/\s+/, ' ')
  s.strip!
  return '' if s.empty?
  s[0] = s[0].upcase
  s << '.' unless s =~ /[.!?]["”’']?\z/
  s
end

def split_into_sentences(paragraphs)
  out = []
  paragraphs.each_with_index do |p, p_idx|
    # Protect common abbreviations before splitting
    safe = p.to_s.dup
    safe.gsub!(/\bU\.S\.A?\./i) { |m| m.gsub('.', '<DOT>') }
    safe.gsub!(/\bU\.K\./i, 'U<DOT>K<DOT>')
    safe.gsub!(/\bU\.N\./i, 'U<DOT>N<DOT>')
    safe.gsub!(/\b(Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|Rs|No|vs|Jan|Feb|Mar|Apr|Aug|Sep|Oct|Nov|Dec)\./i, '\1<DOT>')
    safe.gsub!(/(\d)\.(\d)/, '\1<DOT>\2')
    safe.scan(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/).each do |raw|
      s = raw.gsub('<DOT>', '.').strip
      next if s.length < 34
      next if s.include?('Photo Credit:') || s.include?('| Photo')
      next if s =~ /^(?:Read also|Also read|Image|Photo|File photo|Representational|Source:|Courtesy:)/i
      out << { text: s, para: p_idx }
    end
  end
  out
end

def call_gemini_eli5(title, summary, paragraphs, target_count)
  api_key = ENV['GEMINI_API_KEY'].to_s.strip
  return nil if api_key.empty?

  article_text = paragraphs.join("\n\n")[0, 9000]
  prompt = <<~PROMPT
    Explain the following news article in ELI5 (Explain Like I'm 5) style: super clear, warm, everyday plain English with zero jargon or stiff newsroom phrasing.
    Rules:
    - Write #{target_count} concise, complete sentences covering: (1) what happened, (2) why it matters, (3) key details/numbers, and (4) what happens next.
    - Stick strictly to facts in the article. Do not invent anything.
    - Return ONLY valid JSON with this exact shape:
      {"headline_simple":"one short plain-English takeaway line","sentences":["sentence 1","sentence 2",...]}

    Headline: #{title}
    Subhead: #{summary}
    Article:
    #{article_text}
  PROMPT

  uri = URI("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=#{CGI.escape(api_key)}")
  http = Net::HTTP.new(uri.host, uri.port)
  http.use_ssl = true
  http.open_timeout = 8
  http.read_timeout = 15

  req = Net::HTTP::Post.new(uri.request_uri)
  req['Content-Type'] = 'application/json'
  req.body = JSON.generate({
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.3 }
  })

  res = http.request(req)
  return nil unless res.is_a?(Net::HTTPSuccess)

  outer = JSON.parse(res.body)
  raw_text = outer.dig('candidates', 0, 'content', 'parts', 0, 'text').to_s
  parsed = JSON.parse(raw_text)
  return nil unless parsed.is_a?(Hash) && parsed['sentences'].is_a?(Array) && !parsed['sentences'].empty?

  {
    takeaway: parsed['headline_simple'].to_s.strip,
    sentences: parsed['sentences'].map { |s| s.to_s.strip }.reject(&:empty?),
    engine: 'ai'
  }
rescue StandardError => e
  warn "[ELI5 Gemini fallback] #{e.message}"
  nil
end

def generate_eli5_summary(title:, summary:, paragraphs:)
  paras = Array(paragraphs).map(&:to_s).reject(&:empty?)
  full_text = ([title.to_s, summary.to_s] + paras).join(' ')
  word_count = full_text.split(/\s+/).size

  # Adaptive length based on article weight
  if word_count >= 750 || paras.length >= 12
    target_count = 8
    weight_label = 'Deep report'
  elsif word_count >= 420 || paras.length >= 7
    target_count = 6
    weight_label = 'Full report'
  else
    target_count = 5
    weight_label = 'Quick read'
  end

  # Collect helpful "Words made simple" jargon decoders found in the article
  lower_full = full_text.downcase
  jargon = []
  ELI5_GLOSSARY.each do |term, meaning|
    if lower_full =~ /\b#{Regexp.escape(term)}\b/i
      display_term = term.length <= 4 ? term.upcase : term.split(' ').map(&:capitalize).join(' ')
      jargon << { term: display_term, meaning: meaning }
      break if jargon.length >= 4
    end
  end

  # Optional AI upgrade if GEMINI_API_KEY is present
  ai_result = call_gemini_eli5(title, summary, paras, target_count)
  if ai_result
    return {
      ok: true,
      takeaway: ai_result[:takeaway].empty? ? clean_eli5_sentence(summary.to_s.empty? ? title : summary) : ai_result[:takeaway],
      sentences: ai_result[:sentences],
      sentenceCount: ai_result[:sentences].length,
      weightLabel: weight_label,
      wordCount: word_count,
      jargon: jargon,
      engine: 'ai'
    }
  end

  # Built-in smart extractive + plain-English ELI5 engine (works everywhere with zero API keys!)
  all_sents = split_into_sentences(paras)

  # Handle very short or RSS-only articles gracefully
  if all_sents.empty?
    fallback_sents = []
    fallback_sents << clean_eli5_sentence(title) unless title.to_s.strip.empty?
    fallback_sents << clean_eli5_sentence(summary) unless summary.to_s.strip.empty?
    fallback_sents.uniq!
    return {
      ok: true,
      takeaway: fallback_sents.first || 'Quick headline summary',
      sentences: fallback_sents,
      sentenceCount: fallback_sents.length,
      weightLabel: 'Brief update',
      wordCount: word_count,
      jargon: jargon,
      engine: 'local'
    }
  end

  # Build term frequency & headline boost map
  title_toks = story_tokens("#{title} #{summary}")
  tf = Hash.new(0)
  all_sents.each do |item|
    story_tokens(item[:text]).each { |w| tf[w] += 1 }
  end

  total_sents = all_sents.length
  scored = all_sents.each_with_index.map do |item, idx|
    toks = story_tokens(item[:text])
    next nil if toks.empty?

    tf_score = toks.sum { |w| [tf[w], 5].min } / Math.sqrt(toks.size + 2.0)
    title_overlap = (toks & title_toks).size * 1.6
    # Prefer clear medium-length sentences (14-34 words) over sprawling 60-word legalese
    wc = item[:text].split(/\s+/).size
    length_score = if wc >= 12 && wc <= 34
                     2.0
                   elsif wc < 12
                     0.6
                   else
                     -0.06 * (wc - 34)
                   end
    # Numbers/facts/quotes often carry concrete ELI5 clarity
    fact_bonus = (item[:text] =~ /\b\d+(?:[.,]\d+)?\s*(?:%|crore|lakh|million|billion|years|months|days|hours|km)\b/i) ? 1.4 : 0.0
    # Slight arc bonus for opening lead and concluding takeaway
    pos_ratio = idx.to_f / [total_sents - 1, 1].max
    arc_bonus = (idx == 0 ? 3.2 : (idx == 1 ? 1.5 : (pos_ratio > 0.78 ? 1.0 : 0.0)))

    {
      idx: idx,
      text: item[:text],
      tokens: toks,
      score: tf_score + title_overlap + length_score + fact_bonus + arc_bonus
    }
  end.compact

  # MMR selection across narrative arc so sentences cover Beginning -> Middle -> End with zero repetition
  selected = []
  # Always seed with the clearest opening sentence
  first_pick = scored.first
  selected << first_pick if first_pick

  remaining = scored.reject { |s| s == first_pick }
  while selected.length < target_count && !remaining.empty?
    best = remaining.max_by do |cand|
      max_sim = selected.map do |sel|
        shared = (cand[:tokens] & sel[:tokens]).size
        union = (cand[:tokens] | sel[:tokens]).size
        union > 0 ? shared.to_f / union : 0.0
      end.max || 0.0
      # Penalize sentences too similar to already-picked ones
      cand[:score] - (max_sim * 9.5)
    end
    break if best.nil?
    selected << best
    remaining.delete(best)
  end

  # Restore natural story reading order & simplify into crisp ELI5 sentences
  ordered_sentences = selected.sort_by { |s| s[:idx] }.map { |s| clean_eli5_sentence(s[:text]) }.reject(&:empty?).uniq

  # Simple plain-English big-picture opener
  takeaway = if !summary.to_s.strip.empty? && summary.to_s.strip.length <= 220
               clean_eli5_sentence(summary)
             else
               clean_eli5_sentence(title)
             end

  {
    ok: true,
    takeaway: takeaway,
    sentences: ordered_sentences,
    sentenceCount: ordered_sentences.length,
    weightLabel: weight_label,
    wordCount: word_count,
    jargon: jargon,
    engine: 'local'
  }
end

class SummaryCache
  def initialize
    @mutex = Mutex.new
    @store = {}
  end

  def fetch(key)
    @mutex.synchronize do
      hit = @store[key]
      return hit[:data] if hit && (Time.now.to_i - hit[:ts]) < 3600
    end
    data = yield
    @mutex.synchronize do
      @store.shift if @store.size > 120
      @store[key] = { ts: Time.now.to_i, data: data }
    end
    data
  end
end

class ArticleCache
  def initialize
    @mutex = Mutex.new
    @store = {}
  end

  def fetch(url_str)
    @mutex.synchronize do
      cached = @store[url_str]
      return cached[:data] if cached && (Time.now.to_i - cached[:ts]) < 1800
    end

    html = fetch_url(url_str, 4, browser_ua: true)
    data = extract_article_data(html, url_str)

    @mutex.synchronize do
      @store.shift if @store.size > 100
      @store[url_str] = { ts: Time.now.to_i, data: data }
    end

    data
  end
end

# --- EMAIL OTP AUTH & PER-USER PRIVATE STATE STORE ---
class AuthStore
  def initialize
    @mutex = Mutex.new
    @otps = load_json(OTPS_FILE)
    @sessions = load_json(SESSIONS_FILE)
  end

  def load_json(path)
    return {} unless File.exist?(path)
    JSON.parse(File.read(path))
  rescue StandardError
    {}
  end

  def save_json(path, obj)
    tmp = "#{path}.tmp"
    File.write(tmp, JSON.pretty_generate(obj))
    File.rename(tmp, path)
  end

  def normalize_email(raw)
    email = raw.to_s.strip.downcase
    return nil unless email =~ /\A[^@\s]+@[^@\s]+\.[^@\s]+\z/
    email
  end

  def user_id_for(email)
    Digest::SHA256.hexdigest(email)[0, 24]
  end

  def send_otp_email(email, code)
    resend_key = ENV['RESEND_API_KEY'].to_s.strip
    return { delivered: false, mode: 'preview' } if resend_key.empty?

    uri = URI('https://api.resend.com/emails')
    http = Net::HTTP.new(uri.host, uri.port)
    http.use_ssl = true
    http.open_timeout = 8
    http.read_timeout = 10

    req = Net::HTTP::Post.new(uri.request_uri)
    req['Authorization'] = "Bearer #{resend_key}"
    req['Content-Type'] = 'application/json'
    from_addr = ENV['OTP_FROM_EMAIL'] || 'The Broadsheet <onboarding@resend.dev>'
    req.body = JSON.generate({
      from: from_addr,
      to: [email],
      subject: "Your Broadsheet sign-in code: #{code}",
      html: "<div style='font-family:sans-serif;max-width:420px;padding:24px;border:2px solid #0B0B0F;border-radius:12px'><h2 style='margin:0 0 8px'>THE BROADSHEET</h2><p>Your 6-digit sign-in code is:</p><div style='font-size:32px;font-weight:800;letter-spacing:6px;background:#FFD000;padding:12px 18px;display:inline-block;border:2px solid #0B0B0F'>#{code}</div><p style='color:#555;font-size:13px;margin-top:16px'>Expires in 10 minutes.</p></div>"
    })

    res = http.request(req)
    if res.is_a?(Net::HTTPSuccess)
      { delivered: true, mode: 'email' }
    else
      warn "[AuthStore] Resend failed (#{res.code}): #{res.body}"
      { delivered: false, mode: 'preview' }
    end
  rescue StandardError => e
    warn "[AuthStore] Email error: #{e.message}"
    { delivered: false, mode: 'preview' }
  end

  def request_otp(raw_email)
    email = normalize_email(raw_email)
    return { ok: false, error: 'Please enter a valid email address.' } unless email

    now = Time.now.to_i
    code = format('%06d', SecureRandom.random_number(1_000_000))

    @mutex.synchronize do
      existing = @otps[email]
      if existing && (now - existing['sentAt'].to_i) < 15
        return { ok: false, error: 'Please wait a few seconds before requesting another code.' }
      end
      @otps[email] = {
        'code' => code,
        'sentAt' => now,
        'expiresAt' => now + OTP_TTL_SECONDS,
        'attempts' => 0
      }
      save_json(OTPS_FILE, @otps)
    end

    delivery = send_otp_email(email, code)
    resp = {
      ok: true,
      email: email,
      delivery: delivery[:mode]
    }
    resp[:previewCode] = code if delivery[:mode] == 'preview'
    resp
  end

  def profile_path(uid)
    File.join(PROFILES_DIR, "#{uid}.json")
  end

  def read_profile(uid, email = nil)
    p = profile_path(uid)
    data = File.exist?(p) ? JSON.parse(File.read(p)) : {}
    resolved_email = (data['email'] || email).to_s
    resolved_name = data['name'].to_s
    initial_src = resolved_name.empty? ? resolved_email : resolved_name
    {
      email: resolved_email,
      name: resolved_name,
      phone: data['phone'].to_s,
      saveDetails: data.key?('saveDetails') ? !!data['saveDetails'] : true,
      initial: initial_src.empty? ? 'U' : initial_src[0].upcase
    }
  rescue StandardError
    { email: email.to_s, name: '', phone: '', saveDetails: true, initial: (email.to_s[0] || 'U').upcase }
  end

  def write_profile(uid, attrs)
    @mutex.synchronize do
      existing = File.exist?(profile_path(uid)) ? (JSON.parse(File.read(profile_path(uid))) rescue {}) : {}
      merged = existing.merge(attrs.transform_keys(&:to_s))
      save_json(profile_path(uid), merged)
      read_profile(uid, merged['email'])
    end
  end

  def verify_otp(raw_email, raw_code, name: nil, phone: nil, save_details: true)
    email = normalize_email(raw_email)
    code = raw_code.to_s.gsub(/\D/, '')
    return { ok: false, error: 'Enter a valid email and 6-digit code.' } unless email && code.length == 6

    now = Time.now.to_i
    @mutex.synchronize do
      rec = @otps[email]
      return { ok: false, error: 'No active code found. Request a new code.' } unless rec
      if now > rec['expiresAt'].to_i
        @otps.delete(email)
        save_json(OTPS_FILE, @otps)
        return { ok: false, error: 'That code expired. Request a fresh one.' }
      end

      rec['attempts'] = rec['attempts'].to_i + 1
      if rec['attempts'] > 5
        @otps.delete(email)
        save_json(OTPS_FILE, @otps)
        return { ok: false, error: 'Too many attempts. Please request a new code.' }
      end

      unless rec['code'] == code
        save_json(OTPS_FILE, @otps)
        return { ok: false, error: 'Incorrect 6-digit code. Try again.' }
      end

      @otps.delete(email)
      save_json(OTPS_FILE, @otps)

      token = SecureRandom.hex(32)
      uid = user_id_for(email)
      @sessions[token] = {
        'email' => email,
        'uid' => uid,
        'saveDetails' => !!save_details,
        'createdAt' => now,
        'expiresAt' => now + SESSION_TTL_SECONDS
      }
      @sessions.delete_if { |_, s| s['expiresAt'].to_i < now }
      save_json(SESSIONS_FILE, @sessions)

      existing_prof = File.exist?(profile_path(uid)) ? (JSON.parse(File.read(profile_path(uid))) rescue {}) : {}
      prof = {
        'email' => email,
        'name' => (!name.to_s.strip.empty? ? name.to_s.strip : existing_prof['name'].to_s),
        'phone' => (!phone.to_s.strip.empty? ? phone.to_s.strip : existing_prof['phone'].to_s),
        'saveDetails' => !!save_details
      }
      save_json(profile_path(uid), prof)

      user_info = read_profile(uid, email).merge(uid: uid)
      { ok: true, token: token, saveDetails: !!save_details, user: user_info }
    end
  end

  def session_from_request(req)
    token = nil
    req.cookies.each do |c|
      token = c.value if c.name == 'broadsheet_sid'
    end
    if token.nil? && req['authorization'].to_s.start_with?('Bearer ')
      token = req['authorization'].to_s.sub('Bearer ', '').strip
    end
    return nil if token.nil? || token.empty?

    now = Time.now.to_i
    @mutex.synchronize do
      s = @sessions[token]
      return nil unless s
      if s['expiresAt'].to_i < now
        @sessions.delete(token)
        save_json(SESSIONS_FILE, @sessions)
        return nil
      end
      prof = read_profile(s['uid'], s['email'])
      prof.merge(token: token, uid: s['uid'])
    end
  end

  def logout(token)
    return if token.nil? || token.empty?
    @mutex.synchronize do
      @sessions.delete(token)
      save_json(SESSIONS_FILE, @sessions)
    end
  end
end

class UserStateStore
  def initialize
    @mutex = Mutex.new
  end

  def path_for(uid)
    uid ? File.join(USERS_DIR, "#{uid}.json") : STATE_FILE
  end

  def read_state(uid)
    @mutex.synchronize do
      p = path_for(uid)
      return nil unless File.exist?(p)
      JSON.parse(File.read(p))
    end
  rescue StandardError
    nil
  end

  def write_state(uid, data)
    @mutex.synchronize do
      p = path_for(uid)
      tmp = "#{p}.tmp"
      File.write(tmp, JSON.pretty_generate(data))
      File.rename(tmp, p)
    end
  end
end

def detect_lan_ip
  Socket.ip_address_list.find { |a| a.ipv4? && !a.ipv4_loopback? && !a.ipv4_multicast? }&.ip_address
rescue StandardError
  nil
end

def local_direct_request?(req)
  return false if req['x-forwarded-for'] || req['x-forwarded-host']
  host = req['host'].to_s.split(':').first.to_s.downcase
  host == 'localhost' || host == '127.0.0.1' || host =~ /\A(?:192\.168\.|10\.|172\.(?:1[6-9]|2\d|3[01])\.)/
end

class NoCacheFileHandler < WEBrick::HTTPServlet::FileHandler
  def service(req, res)
    req.header.delete('if-none-match')
    req.header.delete('if-modified-since')
    super
    res['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
    res['Pragma'] = 'no-cache'
    res['Expires'] = '0'
    res.header.delete('etag')
    res.header.delete('last-modified')
  end
end

def send_json(req, res, obj, status = 200)
  json_str = JSON.generate(obj)
  res.status = status
  res['Content-Type'] = 'application/json; charset=utf-8'
  res['Cache-Control'] = 'no-store'
  if json_str.bytesize > 1024 && req['accept-encoding'].to_s.include?('gzip')
    io = StringIO.new
    gz = Zlib::GzipWriter.new(io)
    gz.write(json_str)
    gz.close
    res['Content-Encoding'] = 'gzip'
    res['Vary'] = 'Accept-Encoding'
    res.body = io.string
  else
    res.body = json_str
  end
end

feed_service = FeedService.new
feed_service.prewarm_async!
article_cache = ArticleCache.new
summary_cache = SummaryCache.new
auth_store = AuthStore.new
state_store = UserStateStore.new

server = WEBrick::HTTPServer.new(
  Port: PORT,
  BindAddress: '0.0.0.0',
  Logger: WEBrick::Log.new($stderr, WEBrick::Log::WARN),
  AccessLog: []
)

server.mount('/', NoCacheFileHandler, PUBLIC_DIR)

server.mount_proc '/health' do |_req, res|
  res.status = 200
  res['Content-Type'] = 'application/json'
  res.body = '{"ok":true}'
end

server.mount_proc '/api/feeds' do |req, res|
  force = req.query['refresh'] == '1' || req.query['refresh'] == 'true'
  data = feed_service.get_feeds(force: force)
  send_json(req, res, data, 200)
end

server.mount_proc '/api/article' do |req, res|
  res['Content-Type'] = 'application/json; charset=utf-8'
  res['Cache-Control'] = 'no-store'
  url_str = req.query['url'].to_s.strip

  begin
    uri = URI.parse(url_str)
    unless %w[http https].include?(uri.scheme) && allowed_article_host?(uri.host)
      res.status = 400
      res.body = JSON.generate({ ok: false, error: 'Unsupported article source URL' })
      next
    end

    data = article_cache.fetch(url_str)
    res.status = 200
    res.body = JSON.generate(data)
  rescue StandardError => e
    res.status = 502
    res.body = JSON.generate({ ok: false, error: e.message })
  end
end

server.mount_proc '/api/summarize' do |req, res|
  res['Content-Type'] = 'application/json; charset=utf-8'
  res['Cache-Control'] = 'no-store'
  if req.request_method != 'POST'
    res.status = 405
    res.body = '{"ok":false,"error":"Method not allowed"}'
    next
  end

  begin
    payload = JSON.parse(req.body.to_s)
    url_str = payload['url'].to_s.strip
    title = payload['title'].to_s
    summary = payload['summary'].to_s
    paragraphs = payload['paragraphs'].is_a?(Array) ? payload['paragraphs'] : []

    # If paragraphs weren't passed yet and URL is supported, fetch them first
    if paragraphs.empty? && !url_str.empty?
      uri = URI.parse(url_str)
      if %w[http https].include?(uri.scheme) && allowed_article_host?(uri.host)
        art_data = article_cache.fetch(url_str)
        paragraphs = art_data[:paragraphs] || []
        title = art_data[:title] if title.empty? && !art_data[:title].to_s.empty?
        summary = art_data[:description] if summary.empty? && !art_data[:description].to_s.empty?
      end
    end

    cache_key = !url_str.empty? ? url_str : Digest::SHA1.hexdigest("#{title}|#{paragraphs.first}")
    result = summary_cache.fetch(cache_key) do
      generate_eli5_summary(title: title, summary: summary, paragraphs: paragraphs)
    end

    res.status = 200
    res.body = JSON.generate(result)
  rescue StandardError => e
    res.status = 400
    res.body = JSON.generate({ ok: false, error: e.message })
  end
end

# --- OTP AUTH & ABOUT PROFILE ENDPOINTS ---
server.mount_proc '/api/auth/me' do |req, res|
  res['Content-Type'] = 'application/json; charset=utf-8'
  res['Cache-Control'] = 'no-store'
  session = auth_store.session_from_request(req)
  res.status = 200
  if session
    res.body = JSON.generate({
      signedIn: true,
      email: session[:email],
      name: session[:name],
      phone: session[:phone],
      saveDetails: session[:saveDetails],
      initial: session[:initial]
    })
  else
    res.body = JSON.generate({ signedIn: false })
  end
end

server.mount_proc '/api/profile' do |req, res|
  res['Content-Type'] = 'application/json; charset=utf-8'
  res['Cache-Control'] = 'no-store'
  if req.request_method != 'POST'
    res.status = 405
    res.body = '{"ok":false,"error":"Method not allowed"}'
    next
  end

  session = auth_store.session_from_request(req)
  unless session
    res.status = 401
    res.body = '{"ok":false,"error":"Please sign in with OTP to save your profile."}'
    next
  end

  begin
    payload = JSON.parse(req.body.to_s)
    name = payload['name'].to_s.strip
    phone = payload['phone'].to_s.strip
    new_email = payload['email'].to_s.strip.downcase
    save_details = payload.key?('saveDetails') ? !!payload['saveDetails'] : session[:saveDetails]

    if !new_email.empty? && new_email !~ /\A[^@\s]+@[^@\s]+\.[^@\s]+\z/
      res.status = 400
      res.body = '{"ok":false,"error":"Please enter a valid email address."}'
      next
    end

    updated = auth_store.write_profile(session[:uid], {
      name: name,
      phone: phone,
      email: new_email.empty? ? session[:email] : new_email,
      saveDetails: save_details
    })

    # Update cookie persistence if saveDetails changed
    if save_details
      res['Set-Cookie'] = "broadsheet_sid=#{session[:token]}; Path=/; Max-Age=#{SESSION_TTL_SECONDS}; HttpOnly; SameSite=Lax"
    else
      res['Set-Cookie'] = "broadsheet_sid=#{session[:token]}; Path=/; HttpOnly; SameSite=Lax"
    end

    res.status = 200
    res.body = JSON.generate({ ok: true, user: updated })
  rescue StandardError => e
    res.status = 400
    res.body = JSON.generate({ ok: false, error: e.message })
  end
end

server.mount_proc '/api/auth/request-otp' do |req, res|
  res['Content-Type'] = 'application/json; charset=utf-8'
  res['Cache-Control'] = 'no-store'
  if req.request_method != 'POST'
    res.status = 405
    res.body = '{"ok":false,"error":"Method not allowed"}'
    next
  end

  begin
    payload = JSON.parse(req.body.to_s)
    result = auth_store.request_otp(payload['email'])
    res.status = result[:ok] ? 200 : 400
    res.body = JSON.generate(result)
  rescue StandardError => e
    res.status = 400
    res.body = JSON.generate({ ok: false, error: e.message })
  end
end

server.mount_proc '/api/auth/verify-otp' do |req, res|
  res['Content-Type'] = 'application/json; charset=utf-8'
  res['Cache-Control'] = 'no-store'
  if req.request_method != 'POST'
    res.status = 405
    res.body = '{"ok":false,"error":"Method not allowed"}'
    next
  end

  begin
    payload = JSON.parse(req.body.to_s)
    save_details = payload.key?('saveDetails') ? !!payload['saveDetails'] : true
    result = auth_store.verify_otp(
      payload['email'],
      payload['code'],
      name: payload['name'],
      phone: payload['phone'],
      save_details: save_details
    )
    if result[:ok]
      if result[:saveDetails]
        res['Set-Cookie'] = "broadsheet_sid=#{result[:token]}; Path=/; Max-Age=#{SESSION_TTL_SECONDS}; HttpOnly; SameSite=Lax"
      else
        res['Set-Cookie'] = "broadsheet_sid=#{result[:token]}; Path=/; HttpOnly; SameSite=Lax"
      end

      uid = result[:user][:uid]
      existing_state = state_store.read_state(uid)
      if existing_state.nil? && payload['guestState'].is_a?(Hash)
        state_store.write_state(uid, payload['guestState'])
        existing_state = payload['guestState']
      end

      res.status = 200
      res.body = JSON.generate({
        ok: true,
        user: {
          email: result[:user][:email],
          name: result[:user][:name],
          phone: result[:user][:phone],
          saveDetails: result[:user][:saveDetails],
          initial: result[:user][:initial]
        },
        state: existing_state
      })
    else
      res.status = 400
      res.body = JSON.generate(result)
    end
  rescue StandardError => e
    res.status = 400
    res.body = JSON.generate({ ok: false, error: e.message })
  end
end

server.mount_proc '/api/auth/logout' do |req, res|
  res['Content-Type'] = 'application/json; charset=utf-8'
  session = auth_store.session_from_request(req)
  auth_store.logout(session[:token]) if session
  res['Set-Cookie'] = 'broadsheet_sid=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax'
  res.status = 200
  res.body = '{"ok":true}'
end

# --- PER-USER PRIVATE STATE SYNC ---
server.mount_proc '/api/state' do |req, res|
  res['Content-Type'] = 'application/json; charset=utf-8'
  res['Cache-Control'] = 'no-store'

  session = auth_store.session_from_request(req)
  uid = session ? session[:uid] : nil

  # Guests on external/cloud hosts stay 100% isolated in their own browser localStorage!
  if uid.nil? && !local_direct_request?(req)
    res.status = 200
    res.body = JSON.generate({ ok: true, state: nil, privateBrowserOnly: true })
    next
  end

  if req.request_method == 'GET'
    state = state_store.read_state(uid)
    res.status = 200
    res.body = JSON.generate({ ok: true, state: state, syncedAccount: !uid.nil? })
  elsif req.request_method == 'POST'
    begin
      parsed = JSON.parse(req.body.to_s)
      state_store.write_state(uid, parsed)
      res.status = 200
      res.body = JSON.generate({ ok: true })
    rescue StandardError => e
      res.status = 400
      res.body = JSON.generate({ ok: false, error: e.message })
    end
  else
    res.status = 405
    res.body = JSON.generate({ ok: false, error: 'Method not allowed' })
  end
end

server.mount_proc '/api/network-info' do |req, res|
  res.status = 200
  res['Content-Type'] = 'application/json; charset=utf-8'
  if local_direct_request?(req)
    lan_ip = detect_lan_ip
    res.body = JSON.generate({
      localUrl: "http://localhost:#{PORT}",
      lanUrl: lan_ip ? "http://#{lan_ip}:#{PORT}" : nil,
      port: PORT
    })
  else
    res.body = JSON.generate({ localUrl: nil, lanUrl: nil })
  end
end

trap('INT') { server.shutdown }
trap('TERM') { server.shutdown }

lan_ip = detect_lan_ip
puts "================================================"
puts "  The Broadsheet — Multi-Source Personal Edition"
puts "  Local:  http://localhost:#{PORT}"
puts "  Phone:  http://#{lan_ip}:#{PORT} (same Wi-Fi)" if lan_ip
puts "================================================"

server.start
