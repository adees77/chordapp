import { parseVideoId } from './youtube';

const ID = 'wXhTHyIgQ_U';

test.each([
  ID,
  `https://www.youtube.com/watch?v=${ID}`,
  `https://youtube.com/watch?v=${ID}&t=42s&list=PL123`,
  `https://m.youtube.com/watch?v=${ID}`,
  `https://music.youtube.com/watch?v=${ID}&feature=share`,
  `https://youtu.be/${ID}`,
  `https://youtu.be/${ID}?si=abc123`,
  `youtu.be/${ID}`,
  `www.youtube.com/watch?v=${ID}`,
  `https://www.youtube.com/shorts/${ID}`,
  `https://www.youtube.com/embed/${ID}`,
  `https://www.youtube.com/live/${ID}?feature=share`,
  `  https://youtu.be/${ID}  `,
])('parses %s', (input) => {
  expect(parseVideoId(input)).toBe(ID);
});

test.each([
  '',
  'hello',
  'https://vimeo.com/123456789',
  'https://www.youtube.com/watch?v=short',
  'https://www.youtube.com/channel/UC1234567890',
  'https://evil.com/watch?v=wXhTHyIgQ_U',
  'https://youtube.com.evil.com/watch?v=wXhTHyIgQ_U',
])('rejects %s', (input) => {
  expect(parseVideoId(input)).toBeNull();
});
