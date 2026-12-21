import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  appendFormattedTranscript,
  formatTranscript,
} from './transcriptFormatter.js'

describe('formatTranscript', () => {
  it('formats the reference spoken Python example into proper sentences', () => {
    const input =
      'python is a programming language it supports object oriented programming and it is easy to learn'
    const expected =
      'Python is a programming language. It supports object-oriented programming, and it is easy to learn.'
    assert.equal(formatTranscript(input), expected)
  })

  it('removes safe filler words and accidental repeated words', () => {
    const input =
      'um django is is a the the web framework uh written in python'
    const result = formatTranscript(input)
    assert.doesNotMatch(result, /\b(um|uh)\b/i)
    assert.doesNotMatch(result, /\bis is\b/i)
    assert.doesNotMatch(result, /\bthe the\b/i)
    assert.match(result, /Django/)
    assert.match(result, /Python/)
  })

  it('preserves and capitalizes common technical terminology', () => {
    const input =
      'i used react django rest api sql mysql and javascript with jwt authentication on aws'
    const result = formatTranscript(input)
    assert.match(result, /^I used React Django REST API SQL MySQL and JavaScript/)
    assert.match(result, /\bJWT\b/)
    assert.match(result, /\bAWS\b/)
  })

  it('normalizes spoken technical phrases and dotted framework names', () => {
    const input =
      'we built a full stack app using react js and node js with a rest api and my sql database'
    const result = formatTranscript(input)
    assert.match(result, /full-stack/)
    assert.match(result, /React\.js/)
    assert.match(result, /Node\.js/)
    assert.match(result, /REST API/)
    assert.match(result, /MySQL/)
  })

  it('adds question marks for clear spoken questions', () => {
    assert.equal(
      formatTranscript('what is the difference between sql and nosql'),
      'What is the difference between SQL and NoSQL?'
    )
    assert.equal(
      formatTranscript('how does jwt work in django'),
      'How does JWT work in Django?'
    )
  })

  it('preserves incorrect technical facts without rewriting them', () => {
    const input = 'python is a compiled database used only for css styling'
    const result = formatTranscript(input)
    assert.equal(
      result,
      'Python is a compiled database used only for CSS styling.'
    )
  })

  it('groups long multi-sentence answers into readable paragraphs', () => {
    const input = [
      'python is a high level language.',
      'django is a backend framework.',
      'react handles the frontend interface.',
      'mysql stores the interview data.',
      'jwt secures the api endpoints.',
    ].join(' ')
    const result = formatTranscript(input)
    assert.ok(result.includes('\n\n'), `Expected paragraph break in: ${result}`)
  })

  it('returns empty string for empty or whitespace input', () => {
    assert.equal(formatTranscript(''), '')
    assert.equal(formatTranscript('   '), '')
  })

  it('appends incremental finalized speech chunks cleanly', () => {
    const first = appendFormattedTranscript(
      '',
      'python is a programming language'
    )
    assert.equal(first, 'Python is a programming language.')

    const second = appendFormattedTranscript(
      first,
      'it works well with django and mysql'
    )
    assert.equal(
      second,
      'Python is a programming language. It works well with Django and MySQL.'
    )
  })
})
