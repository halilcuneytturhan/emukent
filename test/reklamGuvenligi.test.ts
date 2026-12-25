import { expect, test } from 'vitest';
import kaynak from '../plugins/gelir/ios/Sources/GelirPlugin/GelirPlugin.swift?raw';

test('yerel eklentide her reklam isteği mağaza kurulumu denetiminden geçer', () => {
  const istekler = [...kaynak.matchAll(/(\w+)Ad\.load\(with: (.+?), request/g)].map((m) => [m[1], m[2]]);
  expect(istekler).toEqual([
    ['Rewarded', 'ReklamGuvenligi.birim(unit, odullu: true)'],
    ['Interstitial', 'ReklamGuvenligi.birim(unit, odullu: false)'],
  ]);
});

test('gerçek birim yalnız App Store makbuzuyla açılır', () => {
  expect(kaynak).toContain('appStoreReceiptURL?.lastPathComponent == "receipt"');
});
