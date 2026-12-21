// Formats completed speech-to-text output into readable, punctuated sentences
// while strictly preserving the candidate's original technical explanation.

const FILLER_SINGLE_WORDS = new Set([
  'um',
  'umm',
  'uh',
  'uhh',
  'uh-huh',
  'er',
  'erm',
  'ah',
  'ahh',
  'hmm',
])

// Avoid collapsing rare words that can legitimately appear consecutively.
const ALLOWED_CONSECUTIVE_DUPLICATES = new Set(['had', 'that', 'very'])

// Multi-word spoken phrases normalized to standard technical/written form.
const PHRASE_REPLACEMENTS = [
  [/\bobject oriented\b/gi, 'object-oriented'],
  [/\bserver side\b/gi, 'server-side'],
  [/\bclient side\b/gi, 'client-side'],
  [/\bfull stack\b/gi, 'full-stack'],
  [/\bfront end\b/gi, 'front-end'],
  [/\bback end\b/gi, 'back-end'],
  [/\breal time\b/gi, 'real-time'],
  [/\bopen source\b/gi, 'open-source'],
  [/\bsingle page application\b/gi, 'single-page application'],
  [/\bthird party\b/gi, 'third-party'],
  [/\blong term\b/gi, 'long-term'],
  [/\bshort term\b/gi, 'short-term'],
  [/\bhigh level\b/gi, 'high-level'],
  [/\blow level\b/gi, 'low-level'],
  [/\bmulti threaded\b/gi, 'multi-threaded'],
  [/\bcross platform\b/gi, 'cross-platform'],
  [/\bend to end\b/gi, 'end-to-end'],
  [/\bkey value\b/gi, 'key-value'],
  [/\bbuilt in\b/gi, 'built-in'],
  [/\bread only\b/gi, 'read-only'],
  [/\bthread safe\b/gi, 'thread-safe'],
  [/\btype safe\b/gi, 'type-safe'],
  [/\bspeech to text\b/gi, 'speech-to-text'],
  [/\btext to speech\b/gi, 'text-to-speech'],
  [/\bcomma separated\b/gi, 'comma-separated'],
  [/\bcommand line\b/gi, 'command-line'],
  [/\buser interface\b/gi, 'user interface'],
  [/\bdjango rest framework\b/gi, 'Django REST Framework'],
  [/\brest api\b/gi, 'REST API'],
  [/\brest apis\b/gi, 'REST APIs'],
  [/\brestful api\b/gi, 'RESTful API'],
  [/\bmy sql\b/gi, 'MySQL'],
  [/\bmy sequel\b/gi, 'MySQL'],
  [/\bpost gresql\b/gi, 'PostgreSQL'],
  [/\bpost gres\b/gi, 'PostgreSQL'],
  [/\bjava script\b/gi, 'JavaScript'],
  [/\btype script\b/gi, 'TypeScript'],
  [/\bnode js\b/gi, 'Node.js'],
  [/\breact js\b/gi, 'React.js'],
  [/\bnext js\b/gi, 'Next.js'],
  [/\bvue js\b/gi, 'Vue.js'],
  [/\bexpress js\b/gi, 'Express.js'],
  [/\bgit hub\b/gi, 'GitHub'],
  [/\bgit lab\b/gi, 'GitLab'],
  [/\bdev ops\b/gi, 'DevOps'],
  [/\btailwind css\b/gi, 'Tailwind CSS'],
  [/\bspring boot\b/gi, 'Spring Boot'],
  [/\bgoogle gemini\b/gi, 'Google Gemini'],
  [/\bgoogle cloud\b/gi, 'Google Cloud'],
  [/\bvs code\b/gi, 'VS Code'],
  [/\bci cd\b/gi, 'CI/CD'],
  [/\bc i c d\b/gi, 'CI/CD'],
  [/\ba p i s\b/gi, 'APIs'],
  [/\ba p i\b/gi, 'API'],
  [/\bs q l\b/gi, 'SQL'],
  [/\bj w t\b/gi, 'JWT'],
  [/\bo o p\b/gi, 'OOP'],
  [/\bh t t p s\b/gi, 'HTTPS'],
  [/\bh t t p\b/gi, 'HTTP'],
  [/\bh t m l\b/gi, 'HTML'],
  [/\bc s s\b/gi, 'CSS'],
  [/\bd o m\b/gi, 'DOM'],
  [/\bc r u d\b/gi, 'CRUD'],
  [/\bo r m\b/gi, 'ORM'],
  [/\ba w s\b/gi, 'AWS'],
  [/\bu i\b/gi, 'UI'],
  [/\bu x\b/gi, 'UX'],
  [/\bjson web token\b/gi, 'JSON Web Token'],
]

// Exact lowercase -> preferred casing map for technical terms and contractions.
const TERM_CASING = {
  // Pronouns & contractions
  i: 'I',
  im: "I'm",
  "i'm": "I'm",
  ive: "I've",
  "i've": "I've",
  "i'll": "I'll",
  "i'd": "I'd",
  dont: "don't",
  doesnt: "doesn't",
  didnt: "didn't",
  cant: "can't",
  wont: "won't",
  isnt: "isn't",
  arent: "aren't",
  wasnt: "wasn't",
  werent: "weren't",
  havent: "haven't",
  hasnt: "hasn't",
  hadnt: "hadn't",
  wouldnt: "wouldn't",
  couldnt: "couldn't",
  shouldnt: "shouldn't",
  thats: "that's",
  youre: "you're",
  theyre: "they're",
  heres: "here's",
  theres: "there's",
  whats: "what's",
  whos: "who's",

  // Languages & data formats
  python: 'Python',
  javascript: 'JavaScript',
  typescript: 'TypeScript',
  java: 'Java',
  golang: 'Golang',
  rust: 'Rust',
  php: 'PHP',
  ruby: 'Ruby',
  swift: 'Swift',
  kotlin: 'Kotlin',
  sql: 'SQL',
  nosql: 'NoSQL',
  graphql: 'GraphQL',
  html: 'HTML',
  html5: 'HTML5',
  css: 'CSS',
  css3: 'CSS3',
  scss: 'SCSS',
  sass: 'Sass',
  json: 'JSON',
  xml: 'XML',
  yaml: 'YAML',
  toml: 'TOML',
  bash: 'Bash',
  powershell: 'PowerShell',

  // Frameworks & libraries
  django: 'Django',
  drf: 'DRF',
  flask: 'Flask',
  fastapi: 'FastAPI',
  react: 'React',
  reactjs: 'React.js',
  'react.js': 'React.js',
  nextjs: 'Next.js',
  'next.js': 'Next.js',
  vue: 'Vue',
  vuejs: 'Vue.js',
  'vue.js': 'Vue.js',
  angular: 'Angular',
  nodejs: 'Node.js',
  'node.js': 'Node.js',
  expressjs: 'Express.js',
  'express.js': 'Express.js',
  tailwind: 'Tailwind',
  bootstrap: 'Bootstrap',
  redux: 'Redux',
  pandas: 'Pandas',
  numpy: 'NumPy',
  tensorflow: 'TensorFlow',
  pytorch: 'PyTorch',
  pytest: 'pytest',
  vite: 'Vite',
  webpack: 'Webpack',

  // Databases
  mysql: 'MySQL',
  postgresql: 'PostgreSQL',
  postgres: 'PostgreSQL',
  sqlite: 'SQLite',
  mongodb: 'MongoDB',
  redis: 'Redis',
  mariadb: 'MariaDB',
  oracle: 'Oracle',
  dynamodb: 'DynamoDB',
  firebase: 'Firebase',
  supabase: 'Supabase',
  orm: 'ORM',
  acid: 'ACID',

  // Web, APIs & architecture
  api: 'API',
  apis: 'APIs',
  rest: 'REST',
  restful: 'RESTful',
  http: 'HTTP',
  https: 'HTTPS',
  tcp: 'TCP',
  udp: 'UDP',
  ip: 'IP',
  dns: 'DNS',
  ssl: 'SSL',
  tls: 'TLS',
  cors: 'CORS',
  csrf: 'CSRF',
  xss: 'XSS',
  jwt: 'JWT',
  oauth: 'OAuth',
  oauth2: 'OAuth2',
  sso: 'SSO',
  rbac: 'RBAC',
  crud: 'CRUD',
  mvc: 'MVC',
  mvt: 'MVT',
  mvvm: 'MVVM',
  oop: 'OOP',
  solid: 'SOLID',
  ui: 'UI',
  ux: 'UX',
  dom: 'DOM',
  spa: 'SPA',
  ssr: 'SSR',
  csr: 'CSR',
  cdn: 'CDN',
  url: 'URL',
  urls: 'URLs',
  uri: 'URI',
  uuid: 'UUID',
  cli: 'CLI',
  sdk: 'SDK',
  ide: 'IDE',
  gui: 'GUI',
  cpu: 'CPU',
  gpu: 'GPU',
  ram: 'RAM',
  os: 'OS',

  // Cloud, DevOps & tools
  aws: 'AWS',
  ec2: 'EC2',
  s3: 'S3',
  rds: 'RDS',
  iam: 'IAM',
  vpc: 'VPC',
  cloudfront: 'CloudFront',
  azure: 'Azure',
  gcp: 'GCP',
  docker: 'Docker',
  kubernetes: 'Kubernetes',
  k8s: 'K8s',
  git: 'Git',
  github: 'GitHub',
  gitlab: 'GitLab',
  devops: 'DevOps',
  jenkins: 'Jenkins',
  terraform: 'Terraform',
  nginx: 'Nginx',
  apache: 'Apache',
  linux: 'Linux',
  ubuntu: 'Ubuntu',
  windows: 'Windows',
  macos: 'macOS',
  postman: 'Postman',

  // AI/ML
  ai: 'AI',
  ml: 'ML',
  nlp: 'NLP',
  llm: 'LLM',
  llms: 'LLMs',
  gemini: 'Gemini',
  openai: 'OpenAI',
  chatgpt: 'ChatGPT',
  gpt: 'GPT',
}

const SUBJECT_PRONOUNS = new Set([
  'it',
  'they',
  'we',
  'i',
  'he',
  'she',
  'this',
  'these',
  'those',
  'there',
  'you',
])

const LINKERS_BEFORE_PRONOUN = new Set([
  'and',
  'or',
  'but',
  'so',
  'yet',
  'nor',
  'because',
  'since',
  'while',
  'when',
  'where',
  'if',
  'unless',
  'although',
  'though',
  'whether',
  'that',
  'which',
  'who',
  'whom',
  'whose',
  'before',
  'after',
  'until',
  'as',
  'than',
  'like',
  'for',
  'of',
  'in',
  'on',
  'at',
  'to',
  'by',
  'with',
  'from',
  'into',
  'about',
  'between',
  'through',
  'during',
  'without',
])

const COMMON_VERBS_AFTER_SUBJECT = new Set([
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'has',
  'have',
  'had',
  'do',
  'does',
  'did',
  'can',
  'could',
  'will',
  'would',
  'should',
  'may',
  'might',
  'must',
  'supports',
  'support',
  'uses',
  'use',
  'allows',
  'allow',
  'provides',
  'provide',
  'helps',
  'help',
  'makes',
  'make',
  'works',
  'work',
  'runs',
  'run',
  'handles',
  'handle',
  'stores',
  'store',
  'returns',
  'return',
  'creates',
  'create',
  'manages',
  'manage',
  'enables',
  'enable',
  'improves',
  'improve',
  'ensures',
  'ensure',
  'keeps',
  'keep',
  'gives',
  'give',
  'takes',
  'take',
  'needs',
  'need',
  'follows',
  'follow',
  'implements',
  'implement',
  'offers',
  'offer',
  'contains',
  'contain',
  'includes',
  'include',
  'defines',
  'define',
  'operates',
  'operate',
  'behaves',
  'behave',
  'depends',
  'depend',
  'reduces',
  'reduce',
  'increases',
  'increase',
  'prevents',
  'prevent',
  'validates',
  'validate',
  'connects',
  'connect',
  'communicates',
  'communicate',
  'renders',
  'render',
  'fetches',
  'fetch',
  'sends',
  'send',
  'receives',
  'receive',
  'checks',
  'check',
  'also',
  'usually',
  'often',
  'always',
  'never',
  'directly',
  'automatically',
  'easily',
  'typically',
  'mainly',
  'primarily',
  'mostly',
  'generally',
  'means',
  'refers',
  'represents',
  'separates',
  'processes',
  'generates',
  'saves',
  'loads',
  'reads',
  'writes',
  'updates',
  'deletes',
])

const SINGLE_TRANSITION_STARTERS = new Set([
  'however',
  'therefore',
  'moreover',
  'furthermore',
  'additionally',
  'consequently',
  'nevertheless',
  'otherwise',
  'meanwhile',
  'finally',
  'firstly',
  'secondly',
  'thirdly',
  'basically',
  'actually',
  'overall',
])

const MULTI_TRANSITION_STARTERS = [
  ['for', 'example'],
  ['for', 'instance'],
  ['in', 'addition'],
  ['in', 'conclusion'],
  ['as', 'a', 'result'],
  ['on', 'the', 'other', 'hand'],
  ['in', 'short'],
  ['in', 'summary'],
]

const INTRO_COMMA_WORDS = new Set([
  'however',
  'therefore',
  'moreover',
  'furthermore',
  'additionally',
  'consequently',
  'nevertheless',
  'otherwise',
  'meanwhile',
  'finally',
  'first',
  'firstly',
  'second',
  'secondly',
  'third',
  'thirdly',
  'basically',
  'actually',
  'overall',
  'also',
  'instead',
])

const QUESTION_STARTERS = new Set([
  'what',
  'why',
  'how',
  'when',
  'where',
  'who',
  'whom',
  'which',
  'whose',
  'is',
  'are',
  'was',
  'were',
  'do',
  'does',
  'did',
  'can',
  'could',
  'would',
  'should',
  'will',
  'have',
  'has',
])

const COORDINATING_CONJUNCTIONS = new Set(['and', 'but', 'so', 'yet'])

function normalizeWord(word) {
  return word.toLowerCase().replace(/^[^a-z0-9'+#.-]+|[^a-z0-9'+#.-]+$/g, '')
}

function endsWithPunctuation(token) {
  return /[.!?,;:]$/.test(token)
}

function endsWithTerminal(token) {
  return /[.!?]$/.test(token)
}

function looksLikeVerbAfterSubject(nextToken) {
  if (!nextToken) return false
  const cleaned = normalizeWord(nextToken)
  if (!cleaned) return false
  if (COMMON_VERBS_AFTER_SUBJECT.has(cleaned)) return true
  if (/(n't|'s|'re|'ve|'ll|'d)$/i.test(cleaned)) return true
  return false
}

function removeFillersAndDuplicates(text) {
  const rawTokens = text.split(/\s+/).filter(Boolean)
  const cleanedTokens = []

  for (const token of rawTokens) {
    const bare = normalizeWord(token)
    if (!bare) {
      continue
    }

    if (FILLER_SINGLE_WORDS.has(bare)) {
      // Preserve terminal punctuation if attached to a filler word.
      const punctuationMatch = token.match(/([.!?]+)$/)
      if (punctuationMatch && cleanedTokens.length > 0) {
        const last = cleanedTokens[cleanedTokens.length - 1]
        if (!endsWithTerminal(last)) {
          cleanedTokens[cleanedTokens.length - 1] = `${last}${punctuationMatch[1]}`
        }
      }
      continue
    }

    if (cleanedTokens.length > 0) {
      const prevToken = cleanedTokens[cleanedTokens.length - 1]
      const prevBare = normalizeWord(prevToken)
      if (
        prevBare === bare &&
        !ALLOWED_CONSECUTIVE_DUPLICATES.has(bare) &&
        !endsWithPunctuation(prevToken)
      ) {
        // Keep trailing punctuation on the surviving word if present.
        if (endsWithPunctuation(token)) {
          cleanedTokens[cleanedTokens.length - 1] = token
        }
        continue
      }
    }

    cleanedTokens.push(token)
  }

  return cleanedTokens.join(' ')
}

function applyTechnicalNormalization(text) {
  let result = text

  for (const [pattern, replacement] of PHRASE_REPLACEMENTS) {
    result = result.replace(pattern, replacement)
  }

  return result
    .split(/\s+/)
    .filter(Boolean)
    .map((token) => {
      const match = token.match(/^([^A-Za-z0-9]*)([A-Za-z0-9'.+#-]+)([^A-Za-z0-9]*)$/)
      if (!match) return token
      const [, prefix, core, suffix] = match
      const mapped = TERM_CASING[core.toLowerCase()]
      if (mapped) {
        return `${prefix}${mapped}${suffix}`
      }
      return token
    })
    .join(' ')
}

function matchesMultiTransition(tokens, index) {
  for (const phrase of MULTI_TRANSITION_STARTERS) {
    if (index + phrase.length > tokens.length) continue
    let matches = true
    for (let i = 0; i < phrase.length; i += 1) {
      if (normalizeWord(tokens[index + i]) !== phrase[i]) {
        matches = false
        break
      }
    }
    if (matches) return phrase.length
  }
  return 0
}

function insertSentenceBoundaries(text) {
  const tokens = text.split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return ''

  const output = []
  let wordsSinceBoundary = 0

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i]
    const bare = normalizeWord(token)
    const prevToken = output.length > 0 ? output[output.length - 1] : ''
    const prevBare = normalizeWord(prevToken)
    const prevHasPunctuation = prevToken && endsWithPunctuation(prevToken)

    if (
      output.length > 0 &&
      !prevHasPunctuation &&
      wordsSinceBoundary >= 4 &&
      !LINKERS_BEFORE_PRONOUN.has(prevBare)
    ) {
      const multiLen = matchesMultiTransition(tokens, i)
      const isSingleTransition = SINGLE_TRANSITION_STARTERS.has(bare)
      const isNewSubjectClause =
        SUBJECT_PRONOUNS.has(bare) && looksLikeVerbAfterSubject(tokens[i + 1])

      if (multiLen > 0 || isSingleTransition || isNewSubjectClause) {
        output[output.length - 1] = `${prevToken}.`
        wordsSinceBoundary = 0
      }
    }

    output.push(token)
    wordsSinceBoundary = endsWithTerminal(token) ? 0 : wordsSinceBoundary + 1
  }

  return output.join(' ')
}

function insertSmartCommas(sentence) {
  const tokens = sentence.split(/\s+/).filter(Boolean)
  if (tokens.length === 0) return ''

  // Add comma after introductory transition phrase at start of sentence.
  const firstBare = normalizeWord(tokens[0])
  const multiStartLen = matchesMultiTransition(tokens, 0)
  if (multiStartLen > 0 && tokens.length > multiStartLen) {
    const lastIntroIdx = multiStartLen - 1
    if (!endsWithPunctuation(tokens[lastIntroIdx])) {
      tokens[lastIntroIdx] = `${tokens[lastIntroIdx]},`
    }
  } else if (
    INTRO_COMMA_WORDS.has(firstBare) &&
    tokens.length > 2 &&
    !endsWithPunctuation(tokens[0])
  ) {
    tokens[0] = `${tokens[0]},`
  }

  // Add comma before coordinating conjunctions joining independent clauses.
  const result = []
  let wordsSinceComma = 0

  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i]
    const bare = normalizeWord(token)
    const prevToken = result.length > 0 ? result[result.length - 1] : ''
    const nextToken = tokens[i + 1]
    const nextBare = nextToken ? normalizeWord(nextToken) : ''

    if (
      COORDINATING_CONJUNCTIONS.has(bare) &&
      result.length > 0 &&
      wordsSinceComma >= 3 &&
      !endsWithPunctuation(prevToken) &&
      SUBJECT_PRONOUNS.has(nextBare) &&
      looksLikeVerbAfterSubject(tokens[i + 2])
    ) {
      result[result.length - 1] = `${prevToken},`
      wordsSinceComma = 0
    }

    result.push(token)
    wordsSinceComma = /[,;:]$/.test(token) ? 0 : wordsSinceComma + 1
  }

  return result.join(' ')
}

function isLikelyQuestion(sentence) {
  const trimmed = sentence.trim()
  if (!trimmed) return false
  if (trimmed.endsWith('?')) return true
  if (trimmed.endsWith('.') || trimmed.endsWith('!')) return false

  const words = trimmed.split(/\s+/)
  if (words.length < 3) return false

  const first = normalizeWord(words[0])
  const second = normalizeWord(words[1])

  if (!QUESTION_STARTERS.has(first)) return false

  // Avoid turning declarative sentences starting with "What I did..." into questions.
  if (
    ['what', 'when', 'where', 'why', 'how', 'which'].includes(first) &&
    !['is', 'are', 'was', 'were', 'do', 'does', 'did', 'can', 'could', 'would', 'should', 'will', 'have', 'has', 'about', 'else'].includes(second)
  ) {
    return false
  }

  if (
    ['is', 'are', 'was', 'were', 'do', 'does', 'did', 'can', 'could', 'would', 'should', 'will', 'have', 'has'].includes(first) &&
    !['it', 'this', 'that', 'there', 'they', 'we', 'you', 'i', 'he', 'she', 'not', 'also'].includes(second)
  ) {
    return false
  }

  return true
}

function finalizeSentence(rawSentence) {
  let sentence = rawSentence.trim()
  if (!sentence) return ''

  sentence = insertSmartCommas(sentence)

  // Clean spacing around punctuation.
  sentence = sentence
    .replace(/\s+([.,!?;:])/g, '$1')
    .replace(/([.,!?;:])([A-Za-z0-9])/g, '$1 $2')

  // Preserve technical dot-names like Node.js, React.js, Next.js, Vue.js, Express.js.
  sentence = sentence.replace(
    /\b(Node|React|Next|Vue|Express)\.\s+(js)\b/gi,
    (_, name, ext) => `${name}.${ext.toLowerCase()}`
  )

  if (!endsWithTerminal(sentence)) {
    sentence = isLikelyQuestion(sentence) ? `${sentence}?` : `${sentence}.`
  }

  // Capitalize the very first alphabetic character.
  sentence = sentence.replace(/^([^A-Za-z]*)([a-z])/, (_, prefix, ch) => {
    return `${prefix}${ch.toUpperCase()}`
  })

  return sentence
}

function splitIntoSentences(text) {
  // Temporarily protect known dotted tech names before splitting on sentence punctuation.
  const protectedText = text.replace(
    /\b(Node|React|Next|Vue|Express)\.js\b/gi,
    (match) => match.replace('.', '__DOT__')
  )

  const matches = protectedText.match(/[^.!?]+[.!?]*/g) || []
  return matches
    .map((part) => part.replace(/__DOT__/g, '.').trim())
    .filter(Boolean)
}

function groupIntoParagraphs(sentences) {
  if (sentences.length <= 3) {
    return [sentences.join(' ')]
  }

  const paragraphs = []
  let current = []

  for (let i = 0; i < sentences.length; i += 1) {
    current.push(sentences[i])
    const currentWordCount = current.join(' ').split(/\s+/).length
    const isLast = i === sentences.length - 1

    if (!isLast && (current.length >= 3 || currentWordCount >= 55)) {
      paragraphs.push(current.join(' '))
      current = []
    }
  }

  if (current.length > 0) {
    paragraphs.push(current.join(' '))
  }

  return paragraphs
}

export function formatTranscript(rawText) {
  if (typeof rawText !== 'string') {
    return ''
  }

  const trimmed = rawText.trim()
  if (!trimmed) {
    return ''
  }

  // Preserve explicit paragraph breaks created by the candidate.
  const rawBlocks = trimmed
    .split(/\n{2,}|\r\n\r\n/)
    .map((block) => block.replace(/\s+/g, ' ').trim())
    .filter(Boolean)

  const formattedParagraphs = []

  for (const block of rawBlocks) {
    const withoutFillers = removeFillersAndDuplicates(block)
    if (!withoutFillers) continue

    const normalizedTech = applyTechnicalNormalization(withoutFillers)
    const bounded = insertSentenceBoundaries(normalizedTech)
    const rawSentences = splitIntoSentences(bounded)
    const finalSentences = rawSentences.map(finalizeSentence).filter(Boolean)

    if (finalSentences.length === 0) continue

    if (rawBlocks.length === 1) {
      formattedParagraphs.push(...groupIntoParagraphs(finalSentences))
    } else {
      formattedParagraphs.push(finalSentences.join(' '))
    }
  }

  return formattedParagraphs.join('\n\n')
}

export function appendFormattedTranscript(existingText, newChunk) {
  const formattedChunk = formatTranscript(newChunk)
  if (!formattedChunk) {
    return existingText || ''
  }

  const current = (existingText || '').trimEnd()
  if (!current) {
    return formattedChunk
  }

  const separator = /\n$/.test(existingText || '')
    ? '\n'
    : endsWithTerminal(current)
      ? ' '
      : '. '

  const combined = `${current}${separator}${formattedChunk}`
  const sentences = splitIntoSentences(combined.replace(/\n+/g, ' '))

  // Organize longer multi-sentence spoken answers into readable paragraphs.
  if (sentences.length >= 4 && !current.includes('\n\n')) {
    return groupIntoParagraphs(sentences).join('\n\n')
  }

  return combined
}
