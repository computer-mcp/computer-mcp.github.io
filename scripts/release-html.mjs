import { validateRecord } from "./release.mjs";

export function renderReleaseLinks(html, record) {
  validateRecord(record);
  const published = record.version !== null;
  const url = record.release_url ?? `${record.main_repository}/releases`;
  return html
    .replace(
      /^[ \t]*<template data-(published|unpublished)>\n([\s\S]*?)^[ \t]*<\/template>\n/gm,
      (_template, state, content) => (published === (state === "published") ? content : ""),
    )
    .replace(
      /<a\b([^>]*\sdata-release-link\b[^>]*)>([\s\S]*?)<\/a\s*>/g,
      (_link, attributes, label) => {
        const href = attributes
          .replace(/\s+data-release-link\b/, "")
          .replace(/href="[^"]*"/, `href="${url}"`);
        return published
          ? `<a${href}>${label}</a>`
          : `<a${href.replace(/data-en="[^"]*"/, 'data-en="Release coming soon"')}>即将发布</a>`;
      },
    );
}
