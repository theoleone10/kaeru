import { ankiChanged, getAnkiVersion, subscribeAnkiChanges } from '@/anki/changes';

describe('deck changes', () => {
  it('tells listeners and moves the version on, so Go reloads its deck count', () => {
    const before = getAnkiVersion();
    const heard = jest.fn();
    const stop = subscribeAnkiChanges(heard);
    ankiChanged();
    expect(heard).toHaveBeenCalledTimes(1);
    expect(getAnkiVersion()).toBe(before + 1);
    stop();
    ankiChanged();
    expect(heard).toHaveBeenCalledTimes(1);
  });
});
