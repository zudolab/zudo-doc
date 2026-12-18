#!/usr/bin/env node
// Print the deploy matrix for a target (`all` or one template id) from
// scripts/demos/config.mjs, so the workflow never hard-codes template lists.
//
// Usage: node scripts/demos/select-targets.mjs [all|<template>]
// Writes `matrix=<json>` to $GITHUB_OUTPUT when set, and always to stdout.
// An unknown target exits non-zero instead of producing an empty matrix.

import { appendFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { DemoSelectionError, selectDemos } from "./config.mjs";

export function buildMatrix(target) {
  return {
    include: selectDemos(target).map((entry) => ({
      template: entry.id,
      worker: entry.workerName,
      url: entry.url,
    })),
  };
}

function main() {
  let matrix;
  try {
    matrix = buildMatrix(process.argv[2]);
  } catch (error) {
    if (!(error instanceof DemoSelectionError)) throw error;
    process.stderr.write(`::error::${error.message}\n`);
    process.exit(1);
  }
  const line = `matrix=${JSON.stringify(matrix)}`;
  if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `${line}\n`);
  process.stdout.write(`${line}\n`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
