"use client";

import { useClock } from "@/hooks/use-clock";
import { useAlarms } from "@/hooks/use-alarms";
import { useUserName } from "@/hooks/use-user-name";
import { useWallpaper } from "@/hooks/use-wallpaper";
import { useAlarmSoundSetting } from "@/hooks/use-alarm-sound-setting";
import { ClockDisplay } from "@/components/clock/clock-display";
import { MusicEmbed } from "@/components/clock/music-embed";
import { NewsBanner } from "@/components/clock/news-banner";
import { WeatherWidget } from "@/components/clock/weather-widget";
import { AlarmsDialog } from "@/components/clock/alarms-dialog";
import { AlarmRingingDialog } from "@/components/clock/alarm-ringing-dialog";
import { SettingsDialog } from "@/components/clock/settings-dialog";
import { WallpaperBackground } from "@/components/clock/wallpaper-background";

export default function Home() {
  const now = useClock();
  const { name, updateName } = useUserName();
  const {
    enabled: wallpaperEnabled,
    toggleWallpaper,
    wallpaper,
  } = useWallpaper();
  const { useSong, toggleUseSong } = useAlarmSoundSetting();
  const {
    alarms,
    addAlarm,
    removeAlarm,
    updateAlarm,
    toggleAlarm,
    ringingAlarm,
    dismissRingingAlarm,
    snoozeRingingAlarm,
    nextAlarm,
  } = useAlarms(now);
  const showWallpaper = wallpaperEnabled && !!wallpaper;

  return (
    <div
      className="relative flex h-dvh w-full flex-col overflow-hidden bg-gradient-to-br from-zinc-950 via-black to-zinc-900 text-white"
    >
      {showWallpaper && <WallpaperBackground wallpaper={wallpaper} />}

      <div className="absolute top-4 right-4 z-20 flex items-center gap-1 [@media(orientation:landscape)]:top-6 [@media(orientation:landscape)]:right-6">
        <AlarmsDialog
          alarms={alarms}
          onToggle={toggleAlarm}
          onRemove={removeAlarm}
          onEdit={updateAlarm}
          onAdd={addAlarm}
        />
        <SettingsDialog
          name={name}
          onSave={updateName}
          wallpaperEnabled={wallpaperEnabled}
          onToggleWallpaper={toggleWallpaper}
          alarmSongEnabled={useSong}
          onToggleAlarmSong={toggleUseSong}
        />
      </div>

      <div className="relative z-10 mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col gap-4 p-4 pt-16 [@media(orientation:landscape)]:flex-row [@media(orientation:landscape)]:items-stretch [@media(orientation:landscape)]:gap-6 [@media(orientation:landscape)]:p-6">
        <div className="flex min-h-0 shrink-0 items-center justify-center [@media(orientation:landscape)]:w-[min(320px,38vw)]">
          <MusicEmbed />
        </div>

        <div className="flex flex-1 flex-col items-center justify-center">
          <WeatherWidget />
          <ClockDisplay now={now} name={name} nextAlarm={nextAlarm} />
        </div>
      </div>

      {showWallpaper && (
        <a
          href={wallpaper.creditUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="relative z-10 shrink-0 self-center pb-1 text-[10px] text-white/40 hover:text-white/70"
        >
          {wallpaper.artist} · {wallpaper.credit}
        </a>
      )}

      <NewsBanner alarmRinging={!!ringingAlarm} />

      <AlarmRingingDialog
        alarm={ringingAlarm}
        onDismiss={dismissRingingAlarm}
        onSnooze={snoozeRingingAlarm}
        useSong={useSong}
      />
    </div>
  );
}
