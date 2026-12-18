import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { EventOverlay } from './src/components/EventOverlay';
import { MenuTabs, Tab } from './src/components/MenuTabs';
import { CreateScreen } from './src/screens/CreateScreen';
import { MapScreen } from './src/screens/MapScreen';
import { QuestsScreen } from './src/screens/QuestsScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { QuestProvider, useQuests } from './src/store';
import { colors } from './src/theme';

function Shell() {
  const { state } = useQuests();
  const [tab, setTab] = useState<Tab>('map');
  const [selectedId, setSelectedId] = useState<string>();

  // 새 퀘스트가 도착하면 지도 위에서 맞이하고, 그 퀘스트를 바로 추적해요.
  const head = state.events[0];
  useEffect(() => {
    if (head?.kind === 'arrive') {
      setTab('map');
      setSelectedId(head.questId);
    }
  }, [head?.key]);

  if (!state.loaded) return <View style={styles.root} />;

  return (
    <View style={styles.root}>
      {tab === 'map' ? (
        <MapScreen
          selectedId={selectedId}
          onSelect={setSelectedId}
          onOpenMenu={() => setTab('quests')}
          onCreate={() => setTab('create')}
        />
      ) : (
        <SafeAreaView style={styles.menu} edges={['top']}>
          <MenuTabs current={tab} onChange={setTab} />
          {tab === 'quests' && (
            <QuestsScreen
              initialId={selectedId}
              onShowOnMap={(id) => {
                setSelectedId(id);
                setTab('map');
              }}
            />
          )}
          {tab === 'create' && <CreateScreen onSent={() => {}} />}
          {tab === 'settings' && <SettingsScreen onDemoArrive={() => {}} />}
        </SafeAreaView>
      )}
      <EventOverlay />
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={styles.page}>
        <QuestProvider>
          <Shell />
        </QuestProvider>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#000' },
  root: {
    flex: 1,
    backgroundColor: colors.bg,
    overflow: 'hidden',
    // 웹에서 볼 때는 폰 너비로
    ...(Platform.OS === 'web' ? { width: '100%', maxWidth: 440, alignSelf: 'center' as const } : {}),
  },
  menu: { flex: 1, backgroundColor: colors.bg },
});
