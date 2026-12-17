import { escapeHtml } from './escape-html';

describe('escapeHtml', () => {
  it('escapes characters that could inject HTML', () => {
    expect(escapeHtml('<script>alert("x")</script> & \'y\'')).toBe(
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;',
    );
  });

  it('leaves normal text unchanged', () => {
    expect(escapeHtml('Campus Music Festival')).toBe('Campus Music Festival');
  });
});
