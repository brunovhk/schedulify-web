import { DurationPipe } from './duration.pipe';

describe('DurationPipe', () => {
  it('writes minutes and hours the way the application does', () => {
    const pipe = new DurationPipe();

    expect(pipe.transform(45)).toBe('45 min');
    expect(pipe.transform(60)).toBe('1 h');
    expect(pipe.transform(90)).toBe('1 h 30 min');
  });
});
