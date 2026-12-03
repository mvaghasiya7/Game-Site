/**
 * FormattedText.jsx
 * =================
 * Safely renders inline **bold** and `code` markdown tokens into React elements
 * (<strong> and <code>) without using dangerouslySetInnerHTML.
 */

import React from 'react';

export default function FormattedText({ text, codeClassName = '' }) {
  if (typeof text !== 'string' || !text) {
    return text ?? null;
  }

  // Match **bold** or `code` spans sequentially
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  const parts = text.split(tokenRegex);

  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
          return <strong key={idx}>{part.slice(2, -2)}</strong>;
        }
        if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
          return (
            <code
              key={idx}
              className={codeClassName}
              style={{
                background: 'rgba(148, 163, 184, 0.16)',
                padding: '0.1em 0.35em',
                borderRadius: '4px',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                fontSize: '0.9em',
              }}
            >
              {part.slice(1, -1)}
            </code>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}
