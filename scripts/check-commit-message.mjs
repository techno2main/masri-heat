#!/usr/bin/env node
// Refuse un message de commit hors convention : « type(scope): résumé à
// l'impératif », rédigé en français avec accents.
// Appelé par le hook .githooks/commit-msg et par `npm run lint:commit`.
import fs from "node:fs";

const TYPES = [
  "feat",
  "fix",
  "docs",
  "chore",
  "style",
  "refactor",
  "test",
  "perf",
  "build",
  "ci",
  "revert",
];
const SUBJECT_MAX = 72;
const SUBJECT_RE = new RegExp(`^(${TYPES.join("|")})(\\([a-z0-9._-]+\\))?: (\\S.*)$`);
const EXAMPLE = "feat(backend): seeder les contenus de démonstration";

// Sujets écrits par l'outillage (Git, points de reprise de l'IDE) : hors convention.
const BYPASS = [
  /^(Merge|Revert) /,
  /^(fixup|squash|amend)! /,
  /^cline checkpoint\b/,
  /^index on .+: /,
  /^untracked files on /,
  /^On .+: /,
];

// Mots-outils anglais : un résumé français n'en contient pas.
const ENGLISH_WORDS =
  /\b(the|and|with|from|into|this|that|should|would|prepare|add|adds|update|updates|create|creates|remove|delete|implement|expose|ensure)\b/i;

const SCISSORS = /^# -+ >8 -+/;

function readMessage(args) {
  if (args[0] === "--message" || args[0] === "-m") {
    return args.slice(1).join(" ");
  }
  const file = args[0];
  if (!file) {
    console.error(
      'usage : node scripts/check-commit-message.mjs <fichier> | --message "<texte>"',
    );
    process.exit(2);
  }
  return fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
}

function subjectOf(message) {
  for (const line of message.split("\n")) {
    if (SCISSORS.test(line)) break;
    if (line.startsWith("#") || line.trim() === "") continue;
    return line.trim();
  }
  return "";
}

const args = process.argv.slice(2);
const message = readMessage(args);
const subject = subjectOf(message);

if (subject === "") {
  console.error("Message de commit refusé : le sujet est vide.");
  process.exit(1);
}

if (BYPASS.some((pattern) => pattern.test(subject))) {
  process.exit(0);
}

const errors = [];
const match = subject.match(SUBJECT_RE);

if (!match) {
  errors.push(
    `le sujet doit suivre « type(scope): résumé » avec un type parmi ${TYPES.join(", ")}`,
  );
} else {
  const summary = match[3];
  if (!/^[a-zà-öø-ÿ0-9]/.test(summary)) {
    errors.push(
      "le résumé doit commencer par une minuscule (une majuscule signale une phrase anglaise)",
    );
  }
  if (/\.$/.test(summary)) {
    errors.push("le résumé ne se termine pas par un point");
  }
}

const english = subject.match(ENGLISH_WORDS);
if (english) {
  errors.push(
    `le sujet semble écrit en anglais (« ${english[1]} ») : rédiger le message en français avec accents`,
  );
}

if (subject.length > SUBJECT_MAX) {
  errors.push(`le sujet dépasse ${SUBJECT_MAX} caractères (${subject.length})`);
}

if (errors.length > 0) {
  console.error("Message de commit refusé :");
  for (const error of errors) console.error(`  - ${error}`);
  console.error("");
  console.error(
    "Convention du dépôt : messages en français avec accents, au format « type(scope): résumé à l'impératif ».",
  );
  console.error(`Exemple : ${EXAMPLE}`);
  process.exit(1);
}

process.exit(0);
