import { useSQLiteContext } from 'expo-sqlite';
import { Alert, Pressable, View } from 'react-native';
import { Group, Page, Row, rowStyles, Toggle } from '@/components/SettingsRows';
import { T } from '@/components/ui';
import { nativeGraderAvailable } from '@/sentence/grader';
import { cancelDownload, checkForModelUpdate, deleteModel, downloadModel, formatSizeMb, modelSizeDisplayMb, useModelState } from '@/sentence/model';
import { useApp } from '@/state/AppProvider';

export default function SentenceSettings() {
  const db = useSQLiteContext();
  const { settings, updateSettings, colors } = useApp();
  const model = useModelState();
  const hasNativeGrader = nativeGraderAvailable();
  const modelSizeMb = modelSizeDisplayMb(model);

  const toggleSentencePractice = async (on: boolean) => {
    await updateSettings({ sentencePracticeEnabled: on });
    // Nothing downloads while it's off; the Cancel row is hidden then too.
    if (!on) cancelDownload().catch(() => undefined);
    if (on && hasNativeGrader) {
      checkForModelUpdate(db, { sentencePracticeEnabled: true, graderAutoDownload: settings.graderAutoDownload }, { force: !model.installedVersion }).catch(() => undefined);
    }
  };

  const confirmDeleteModel = () =>
    Alert.alert('Delete sentence checker?', 'Frees up space on your phone. Your saved sentences and checkmarks stay.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          deleteModel(db).catch(() => undefined);
        },
      },
    ]);

  const redownload = async () => {
    await deleteModel(db);
    await downloadModel(db);
  };

  return (
    <Page>
      <Group>
        <Row
          label="Sentence practice"
          detail={`Write your own sentence after each lesson. Checked on your phone. Needs a one-time ${modelSizeMb} MB download.`}
        >
          <Toggle value={settings.sentencePracticeEnabled} onValueChange={toggleSentencePractice} label="Sentence practice" />
        </Row>
        {model.paused && (
          <View style={[rowStyles.row, { borderTopColor: colors.border }]}>
            <T variant="small" color={colors.notice} style={{ flex: 1 }} jp={false}>
              {model.pausedMessage ?? 'Sentence practice is temporarily paused.'}
            </T>
          </View>
        )}
        {settings.sentencePracticeEnabled && (
          <>
            <Row label="Download automatically on Wi-Fi">
              <Toggle value={settings.graderAutoDownload} onValueChange={(v) => updateSettings({ graderAutoDownload: v })} label="Download automatically on Wi-Fi" />
            </Row>
            {hasNativeGrader && (
              model.status === 'downloading' || model.updating ? (
                <Row label="Sentence checker" detail={`${model.updating ? 'Updating' : 'Downloading'}… ${Math.round(model.progress * 100)}%`}>
                  <Pressable onPress={() => cancelDownload()} accessibilityRole="button" hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }}>
                    <T variant="body" color={colors.accentInk} style={{ fontWeight: '700' }} jp={false}>
                      Cancel
                    </T>
                  </Pressable>
                </Row>
              ) : model.status === 'loading' && !model.installedVersion ? (
                <Row label="Sentence checker" detail="Download complete. Getting it ready…">{null}</Row>
              ) : model.status === 'failed' && model.installedVersion ? (
                <Row label={`Sentence checker (${modelSizeMb} MB)`} detail="Couldn't load on this phone. Download it again to fix it.">
                  <Pressable onPress={() => redownload().catch(() => undefined)} accessibilityRole="button" hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }}>
                    <T variant="body" color={colors.accentInk} style={{ fontWeight: '700' }} jp={false}>
                      Re-download
                    </T>
                  </Pressable>
                </Row>
              ) : model.installedVersion ? (
                <Row label={`Sentence checker (${model.installedBytes ? formatSizeMb(model.installedBytes) : modelSizeMb} MB)`} detail="Downloaded">
                  <Pressable onPress={confirmDeleteModel} accessibilityRole="button" hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }}>
                    <T variant="body" color={colors.wrongText} style={{ fontWeight: '700' }} jp={false}>
                      Delete
                    </T>
                  </Pressable>
                </Row>
              ) : (
                <Row
                  label={`Sentence checker (${modelSizeMb} MB)`}
                  detail={model.downloadError ?? 'Not downloaded yet'}
                >
                  <Pressable onPress={() => downloadModel(db)} accessibilityRole="button" hitSlop={8} style={{ minHeight: 44, justifyContent: 'center' }}>
                    <T variant="body" color={colors.accentInk} style={{ fontWeight: '700' }} jp={false}>
                      Download
                    </T>
                  </Pressable>
                </Row>
              )
            )}
          </>
        )}
      </Group>
    </Page>
  );
}
