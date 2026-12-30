import React, { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { LINKS, type StationPage } from '../config';
import bundled from '../../data/programs.json';
import { useGuide } from '../hooks/useGuide';
import { broadcastDay, clock, days } from '../services/guide';
import { colors as c } from '../theme';

type Props = { showId: string | null; selectShow: (id: string | null) => void; page: StationPage; back: string; close: () => void; open: (page: StationPage) => void };

export default function GuideScreen({ showId, selectShow, page, back, close, open }: Props) {
  const { guide: { programs, schedule }, status, refresh } = useGuide();
  const daily = page.url === LINKS.schedule;
  const [day, select] = useState(() => daily ? broadcastDay(new Date()) : 0);
  const [query, search] = useState('');
  const selected = showId ?? (page.url === LINKS.live ? 'live-wayo' : null);
  const current = programs.shows.find(item => item.id === selected);
  // Older cached feeds contain only titles and airtimes.
  const show = current?.description !== undefined ? current :
    { ...bundled.shows.find(item => item.id === selected), ...current };
  const backLabel = showId ? page.title : back;
  const rows = daily ? schedule.days[day]!.map(slot => ({
    ...slot, detail: clock(slot.start) + ' – ' + clock(slot.end),
  })) : programs.shows.filter(show =>
    (show.title + ' ' + show.kind).toLowerCase().includes(query.trim().toLowerCase())
  ).map(show => ({ ...show, detail: show.kind + ' · ' + show.time }));

  return <>
    {selected && <ScrollView key={selected} style={{ flex: 1 }} contentContainerStyle={s.body}>
      <Pressable accessibilityRole="button" accessibilityLabel={'Back to ' + backLabel}
        onPress={() => showId ? selectShow(null) : close()}>
        <Text style={s.action}>‹ {backLabel}</Text>
      </Pressable>
      {show.title ? <>
        {show.artwork && <Image source={{ uri: 'https://wayofm.org' + show.artwork }}
          resizeMode="contain" style={{ width: '100%', height: 170 }} />}
        <Text accessibilityRole="header" style={s.title}>{show.title}</Text>
        <Text style={s.name}>{show.kind} · {show.time} ET</Text>
        {!!show.hosts && <Text style={s.byline}>Hosted by {show.hosts}</Text>}
        {!!show.description && <Text selectable style={s.copy}>{show.description}</Text>}
        {!!show.videos?.length && <>
          <Text accessibilityRole="header" style={s.name}>Performances</Text>
          <View style={s.list}>{show.videos.map(video =>
            <Pressable key={video.id} accessibilityRole="button" accessibilityLabel={'Play ' + video.title}
              style={s.row} onPress={() => open({ title: video.title, url: 'https://youtu.be/' + video.id })}>
              <Text style={s.action}>▶  </Text><Text style={[s.name, { flex: 1 }]}>{video.title}</Text>
            </Pressable>)}</View>
        </>}
      </> : <Text style={s.copy}>This show is missing from the current guide.</Text>}
      <Pressable accessibilityRole="button" onPress={() => open({ title: show?.title ?? page.title,
        url: 'https://wayofm.org/shows/' + selected })}>
        <Text style={s.action}>All episodes on wayofm.org ↗</Text>
      </Pressable>
    </ScrollView>}
    {page.url !== LINKS.live && <ScrollView style={{ flex: 1, display: selected ? 'none' : 'flex' }} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
    <View style={s.line}>
      <Pressable accessibilityRole="button" accessibilityLabel={'Back to ' + back} onPress={close}>
        <Text style={s.action}>‹ {back}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={refresh}><Text style={s.action}>Refresh</Text></Pressable>
    </View>
    <Text style={s.title}>{daily ? 'Schedule' : 'Program guide'}</Text>
    <Text style={s.meta}>{status} · {programs.version.slice(0,10)}</Text>
    {daily ? <>
      <Text style={s.name}>{schedule.week}</Text>
      <Text style={s.meta}>Eastern time · Each day starts at 6 AM</Text>
      <View style={s.line}>{days.map((name,i) =>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: day === i }}
          key={name} style={[s.day, day === i && { backgroundColor: c.blue }]} onPress={() => select(i)}>
          <Text style={{ fontSize: 12, fontWeight: '700', color: day === i ? c.white : c.ink }}>{name}</Text>
        </Pressable>)}</View>
    </> : <TextInput style={s.input} placeholder="Search shows or genres" placeholderTextColor={c.muted}
      accessibilityLabel="Search shows or genres" value={query} onChangeText={search} />}
    <Pressable accessibilityRole="button" onPress={() => open(page)}>
      <Text style={s.action}>View on wayofm.org ↗</Text>
    </Pressable>
    {!rows.length && <Text style={s.meta}>No matching shows. Try another search.</Text>}
    <View style={s.list}>{rows.map(({id,title,detail},i) =>
      <Pressable key={i} disabled={!id} accessibilityRole={id ? 'button' : 'text'} style={s.row}
        onPress={() => selectShow(id)}>
        <View style={{ flex: 1, gap: 5 }}>
          <Text style={s.name}>{title}</Text><Text style={s.meta}>{detail}</Text>
        </View>
        {id && <Text style={s.action}>›</Text>}
      </Pressable>)}</View>
  </ScrollView>}</>;
}

const s = StyleSheet.create({
  copy: { fontSize: 16, lineHeight: 25, color: c.ink },
  byline: { fontSize: 15, lineHeight: 22, color: c.muted },
  body: { padding: 18, gap: 12 },
  title: { color: c.ink, fontSize: 34, fontWeight: '900', letterSpacing: -1 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 2 },
  day: { flex: 1, alignItems: 'center', paddingVertical: 13, backgroundColor: c.paleBlue, borderRadius: 9 },
  action: { color: '#095db7', fontWeight: '700', paddingVertical: 9 },
  input: { padding: 14, borderRadius: 14, backgroundColor: c.white, color: c.ink, fontSize: 16 },
  list: { backgroundColor: c.white, borderRadius: 18, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', padding: 16, borderBottomWidth: 1, borderColor: c.line },
  name: { color: c.ink, fontSize: 17, fontWeight: '800' },
  meta: { color: c.muted, fontSize: 13 },
});
