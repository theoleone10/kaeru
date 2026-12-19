import { isAppleMobileAgent } from '@/web/appStore';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';
const IPAD_OLD = 'Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1';
const IPADOS = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15';
const ANDROID = 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

describe('isAppleMobileAgent', () => {
  it('spots iPhones and older iPads by name', () => {
    expect(isAppleMobileAgent(IPHONE, 5)).toBe(true);
    expect(isAppleMobileAgent(IPAD_OLD, 5)).toBe(true);
  });

  it('spots an iPad that says it is a Mac by its touch screen', () => {
    expect(isAppleMobileAgent(IPADOS, 5)).toBe(true);
  });

  it('leaves a real Mac, Android and Windows on the web version', () => {
    expect(isAppleMobileAgent(IPADOS, 0)).toBe(false);
    expect(isAppleMobileAgent(ANDROID, 5)).toBe(false);
    expect(isAppleMobileAgent(WINDOWS, 10)).toBe(false);
  });
});
