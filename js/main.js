const ENDING_PLAYBACK_ENABLED = true;

const VIDEO_CONFIG = {
  main: "",
  green: "",
  unknown: "",
  gray: ""
};

const LOCAL_VIDEO_CONFIG = {
  main: "assets/video/iphone-compatible/main.mp4",
  green: "assets/video/iphone-compatible/green-ending.mp4",
  unknown: "assets/video/iphone-compatible/unknown-ending.mp4",
  gray: "assets/video/iphone-compatible/gray-ending.mp4"
};

function getVideoSource(key) {
  return VIDEO_CONFIG[key].trim() || LOCAL_VIDEO_CONFIG[key];
}

const futures = {
  guardian: {
    title: "守护",
    eyebrow: "THE FOREST WE KEEP · 01",
    videoKey: "green",
    description: "有人愿意停下脚步，森林便有了重新呼吸的时间。溪水再次清澈，花与蝶回到林间；守护不是一次选择的结果，而是需要持续做出的选择——这片绿色能否留下，取决于之后每一次行动。"
  },
  unknown: {
    title: "未知",
    eyebrow: "A PAGE NOT YET WRITTEN · 02",
    videoKey: "unknown",
    description: "这一页还没有答案。旧的故事轻轻落下，空白里有新的种子等待被写下——下一片叶子，会长成什么模样，由此刻的你决定。"
  },
  imbalance: {
    title: "失衡",
    eyebrow: "WHEN THE BALANCE BREAKS · 03",
    videoKey: "gray",
    description: "当森林的声音逐渐远去，留下的是沉静而漫长的灰白。失去并非突然发生；每一次忽略，都会让世界离原来的模样更远一些。"
  }
};

const mainVideo = document.querySelector("#mainVideo");
const mainPlaceholder = document.querySelector("#mainPlaceholder");
const mainStatusTitle = document.querySelector("#mainStatusTitle");
const mainStatusText = document.querySelector("#mainStatusText");
const mainMediaPath = document.querySelector("#mainMediaPath");
const mainActionButton = document.querySelector("#mainActionButton");
const mainSkipButton = document.querySelector("#mainSkipButton");
const mainStage = document.querySelector("#mainStage");
const mainControls = document.querySelector("#mainControls");
const transitionScreen = document.querySelector("#transitionScreen");
const enterBookButton = document.querySelector("#enterBookButton");
const bookScene = document.querySelector(".book-scene");
const futurePages = [...document.querySelectorAll(".page[data-future]")];
futurePages.forEach((page) => {
  page.dataset.defaultLabel = page.getAttribute("aria-label");
});
const futureView = document.querySelector("#futureView");
const endingVideo = document.querySelector("#endingVideo");
const endingControls = document.querySelector("#endingControls");
const endingPlaceholder = document.querySelector("#endingPlaceholder");
const endingStatusTitle = document.querySelector("#endingStatusTitle");
const endingStatusText = document.querySelector("#endingStatusText");
const endingMediaPath = document.querySelector("#endingMediaPath");
const endingActionButton = document.querySelector("#endingActionButton");
const endingPreviewButton = document.querySelector("#endingPreviewButton");
const leafIntro = document.querySelector("#leafIntro");
const leafStartButton = document.querySelector("#leafStartButton");
const leafStartHint = document.querySelector("#leafStartHint");
const storyIntro = document.querySelector("#storyIntro");
const introStartButton = document.querySelector("#introStartButton");
const futureTitle = document.querySelector("#futureTitle");
const futureEyebrow = document.querySelector("#futureEyebrow");
const futureDescription = document.querySelector("#futureDescription");
const completionScreen = document.querySelector("#completionScreen");
const completionMessage = document.querySelector("#completionMessage");
const reselectButton = document.querySelector("#reselectButton");
const replayButton = document.querySelector("#replayButton");
const seedlingButton = document.querySelector("#seedlingButton");
const seedlingPrompt = document.querySelector("#seedlingPrompt");
const seedlingResult = document.querySelector("#seedlingResult");
const experience = document.querySelector("#experience");
const stages = [storyIntro, leafIntro, mainStage, transitionScreen, bookScene, futureView, completionScreen];

let selectedFuture = null;
let transitionTimer = null;
let stageTransitioning = false;
let endingPlaybackRequest = null;
let mainStarted = false;
let endingStartLocked = false;
let endingFinished = false;
let seedlingGrown = false;
const mediaRecoveryTimers = new WeakMap();

function clearMediaRecoveryTimer(video) {
  const timer = mediaRecoveryTimers.get(video);
  if (timer) window.clearTimeout(timer);
  mediaRecoveryTimers.delete(video);
}

function watchMediaStall(video, onTimeout) {
  clearMediaRecoveryTimer(video);
  if (video.paused || video.ended) return;
  const playbackTime = video.currentTime;
  const timer = window.setTimeout(() => {
    mediaRecoveryTimers.delete(video);
    if (video.paused || video.ended) return;
    if (video.readyState < HTMLMediaElement.HAVE_FUTURE_DATA || video.currentTime <= playbackTime + 0.25) {
      onTimeout();
    }
  }, 15000);
  mediaRecoveryTimers.set(video, timer);
}

function waitForAnimation(element, animationName, fallbackDuration) {
  return new Promise((resolve) => {
    let finished = false;
    const complete = () => {
      if (finished) return;
      finished = true;
      element.removeEventListener("animationend", onAnimationEnd);
      window.clearTimeout(timer);
      resolve();
    };
    const onAnimationEnd = (event) => {
      if (event.animationName === animationName) complete();
    };
    const timer = window.setTimeout(complete, fallbackDuration);
    element.addEventListener("animationend", onAnimationEnd);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      window.setTimeout(complete, 60);
    }
  });
}

async function openIntroFromCover() {
  if (stageTransitioning || leafIntro.classList.contains("is-activating")) return;
  leafStartButton.disabled = true;
  leafIntro.classList.add("is-activating");
  leafStartHint.textContent = "故事正在展开……";
  await waitForAnimation(leafStartButton.querySelector(".cover-leaf-body"), "cover-leaf-open", 1500);
  await transitionToStage(storyIntro, { focusTarget: introStartButton });
}

function resetCover() {
  leafIntro.classList.remove("is-activating");
  leafStartButton.disabled = false;
  leafStartHint.textContent = "触碰一片叶子，开启一段故事";
}

async function startStory() {
  if (mainStarted || stageTransitioning) return;
  mainStarted = true;
  introStartButton.disabled = true;
  mainVideo.muted = false;
  mainVideo.hidden = false;
  mainControls.hidden = false;
  experience.classList.remove("is-intro");
  showStage(mainStage);
  let playbackStarted;
  try {
    playbackStarted = Promise.resolve(mainVideo.play()).then(() => true, () => false);
  } catch {
    playbackStarted = Promise.resolve(false);
  }
  stageTransitioning = true;
  experience.classList.add("is-transitioning");
  try {
    await animateStage(mainStage, "stage-entering");
    if (!await playbackStarted) {
      if (mainVideo.error) {
        showMediaFailure(mainPlaceholder, mainStatusTitle, mainStatusText, mainActionButton, loadMainVideo, mainSkipButton, "跳过并进入三页界面", showTransition);
      } else {
        mainVideo.hidden = true;
        mainControls.hidden = true;
        showMediaPrompt(mainPlaceholder, mainStatusTitle, mainStatusText, mainActionButton, "点击播放主线动画", requestMainPlayback, mainSkipButton);
      }
    }
  } finally {
    experience.classList.remove("is-transitioning");
    stageTransitioning = false;
  }
}

function resetSeedlingInteraction() {
  seedlingButton.classList.remove("is-growing", "is-grown");
  seedlingButton.disabled = false;
  seedlingPrompt.hidden = false;
  seedlingResult.hidden = true;
  seedlingGrown = false;
  seedlingButton.setAttribute("aria-label", "触碰空白纸页，种下一株嫩芽");
}

function markFutureVisited(key) {
  const page = futurePages.find((item) => item.dataset.future === key);
  if (!page) return;
  page.classList.add("is-visited");
  page.querySelector(".page-visited-mark").hidden = false;
  page.setAttribute("aria-label", `${page.dataset.defaultLabel}（已看过）`);
}

function clearVisitedFutures() {
  futurePages.forEach((page) => {
    page.classList.remove("is-visited");
    page.querySelector(".page-visited-mark").hidden = true;
    page.setAttribute("aria-label", page.dataset.defaultLabel);
  });
}

function showMediaLoading(placeholder, title, text, action, secondaryAction) {
  placeholder.classList.add("is-loading");
  placeholder.hidden = false;
  title.textContent = "正在加载影像";
  text.textContent = "正在加载影像，请稍候。";
  action.hidden = true;
  action.disabled = false;
  action.onclick = null;
  if (secondaryAction) secondaryAction.hidden = true;
}

function showMediaPrompt(placeholder, title, text, action, actionLabel, onAction, secondaryAction) {
  placeholder.classList.remove("is-loading");
  placeholder.hidden = false;
  title.textContent = "等待开始播放";
  text.textContent = "浏览器未允许自动播放，请点击下方按钮开始。";
  action.hidden = false;
  action.disabled = false;
  action.textContent = actionLabel;
  action.onclick = onAction;
  if (secondaryAction) secondaryAction.hidden = true;
}

function showMediaFailure(placeholder, title, text, action, retry, secondaryAction, secondaryLabel, onSecondary) {
  placeholder.classList.remove("is-loading");
  placeholder.hidden = false;
  title.textContent = "影像加载失败";
  text.textContent = "请检查网络连接或视频地址后重试；也可以继续浏览作品流程。";
  action.hidden = false;
  action.disabled = false;
  action.textContent = "重试播放";
  action.onclick = retry;
  if (secondaryAction) {
    secondaryAction.hidden = false;
    secondaryAction.textContent = secondaryLabel;
    secondaryAction.onclick = onSecondary;
  }
}

function logMediaError(video) {
  const error = video.error;
  console.error("[媒体错误]", {
    video: video.id,
    source: video.currentSrc || video.src || video.dataset.videoSrc || "(未设置)",
    errorCode: error?.code ?? null,
    errorMessage: error?.message ?? "(浏览器未提供错误详情)",
    networkState: video.networkState,
    readyState: video.readyState
  });
}

function showStage(stage) {
  stages.forEach((screen) => {
    screen.hidden = screen !== stage;
  });
}

function animateStage(stage, className) {
  return new Promise((resolve) => {
    let timer;
    const finish = (event) => {
      if (event && event.target !== stage) return;
      window.clearTimeout(timer);
      stage.removeEventListener("animationend", finish);
      stage.classList.remove(className);
      resolve();
    };

    stage.addEventListener("animationend", finish);
    stage.classList.add(className);
    timer = window.setTimeout(finish, 850);
  });
}

async function transitionToStage(target, { hold = 0, beforeShow, focusTarget } = {}) {
  if (stageTransitioning) return false;
  stageTransitioning = true;
  experience.classList.add("is-transitioning");
  const currentStage = stages.find((stage) => !stage.hidden);

  try {
    if (hold > 0) await new Promise((resolve) => window.setTimeout(resolve, hold));
    if (currentStage && currentStage !== target) await animateStage(currentStage, "stage-leaving");
    if (beforeShow) beforeShow();
    showStage(target);
    await animateStage(target, "stage-entering");
    if (focusTarget) focusTarget.focus({ preventScroll: true });
    return true;
  } finally {
    experience.classList.remove("is-transitioning");
    stageTransitioning = false;
  }
}

async function showTransition() {
  if (stageTransitioning) return;
  window.clearTimeout(transitionTimer);
  mainVideo.pause();
  const entered = await transitionToStage(transitionScreen, { hold: 380, focusTarget: enterBookButton });
  if (entered) transitionTimer = window.setTimeout(enterBook, 1250);
}

async function enterBook() {
  window.clearTimeout(transitionTimer);
  if (stageTransitioning) return;
  await transitionToStage(bookScene, { focusTarget: document.querySelector(".page--guardian") });
}

async function finishEnding() {
  if (!selectedFuture || endingFinished) return;
  if (stageTransitioning) {
    window.setTimeout(finishEnding, 100);
    return;
  }
  endingFinished = true;
  endingVideo.pause();
  markFutureVisited(selectedFuture);
  const messages = {
    guardian: "守护不是一次选择的结果，而是持续的行动；每一次守护，都让森林多一分生机。愿这片绿色，继续向远方生长。",
    unknown: "下一片叶子，由你决定。空白的新页，等待你写下新的开始。",
    imbalance: "当生态失去平衡，沉寂成为提醒。愿改变，从下一次选择开始。"
  };
  completionMessage.textContent = messages[selectedFuture];
  completionScreen.dataset.tone = selectedFuture;
  resetSeedlingInteraction();
  await transitionToStage(completionScreen, {
    hold: 480,
    beforeShow: () => {
      endingVideo.hidden = true;
      endingControls.hidden = true;
      endingPlaceholder.hidden = true;
    },
    focusTarget: reselectButton
  });
}

async function returnToBook() {
  if (stageTransitioning) return;
  resetSeedlingInteraction();
  clearMediaRecoveryTimer(endingVideo);
  endingVideo.pause();
  endingVideo.removeAttribute("src");
  endingVideo.preload = "none";
  endingVideo.load();
  endingPlaybackRequest = null;
  await transitionToStage(bookScene, { focusTarget: document.querySelector(".page--unknown") });
}

async function replayExperience() {
  window.clearTimeout(transitionTimer);
  if (stageTransitioning) return;
  selectedFuture = null;
  clearVisitedFutures();
  resetSeedlingInteraction();
  clearMediaRecoveryTimer(endingVideo);
  endingVideo.pause();
  endingVideo.removeAttribute("src");
  endingVideo.preload = "none";
  endingVideo.load();
  endingVideo.hidden = true;
  endingControls.hidden = true;
  endingPlaceholder.hidden = false;
  endingPlaybackRequest = null;
  endingFinished = false;
  endingStartLocked = false;
  mainStarted = false;
  mainVideo.pause();
  mainVideo.currentTime = 0;
  const entered = await transitionToStage(leafIntro, {
    beforeShow: () => {
      resetCover();
      mainVideo.hidden = true;
      mainControls.hidden = true;
      introStartButton.disabled = false;
      experience.classList.add("is-intro");
    }
  });
  if (!entered) return;
}

function requestMainPlayback() {
  showMediaLoading(mainPlaceholder, mainStatusTitle, mainStatusText, mainActionButton, mainSkipButton);
  mainVideo.hidden = false;
  mainControls.hidden = false;
  Promise.resolve(mainVideo.play()).catch(() => {
    if (mainVideo.error) return;
    mainVideo.hidden = true;
    mainControls.hidden = true;
    showMediaPrompt(
      mainPlaceholder,
      mainStatusTitle,
      mainStatusText,
      mainActionButton,
      "点击播放主线动画",
      requestMainPlayback,
      mainSkipButton
    );
  });
}

function loadMainVideo() {
  showMediaLoading(mainPlaceholder, mainStatusTitle, mainStatusText, mainActionButton, mainSkipButton);
  mainVideo.pause();
  mainVideo.src = mainVideo.dataset.videoSrc;
  mainVideo.load();
  requestMainPlayback();
}

function startMainVideo() {
  mainVideo.dataset.videoSrc = getVideoSource("main");
  mainMediaPath.textContent = "";
  mainMediaPath.hidden = true;
  mainActionButton.textContent = "点击播放主线动画";
  mainActionButton.onclick = requestMainPlayback;
  mainSkipButton.hidden = true;
  mainSkipButton.onclick = showTransition;
  mainVideo.onplaying = () => {
    clearMediaRecoveryTimer(mainVideo);
    mainVideo.hidden = false;
    mainControls.hidden = false;
    mainPlaceholder.classList.remove("is-loading");
    mainPlaceholder.hidden = true;
  };
  mainVideo.onwaiting = () => {
    if (!mainVideo.paused && !mainVideo.ended) {
      showMediaLoading(mainPlaceholder, mainStatusTitle, mainStatusText, mainActionButton, mainSkipButton);
      watchMediaStall(mainVideo, () => {
        showMediaFailure(
          mainPlaceholder,
          mainStatusTitle,
          mainStatusText,
          mainActionButton,
          loadMainVideo,
          mainSkipButton,
          "跳过并进入三页界面",
          showTransition
        );
      });
    }
  };
  mainVideo.onstalled = mainVideo.onwaiting;
  mainVideo.onsuspend = () => clearMediaRecoveryTimer(mainVideo);
  mainVideo.oncanplay = () => clearMediaRecoveryTimer(mainVideo);
  mainVideo.onloadeddata = () => clearMediaRecoveryTimer(mainVideo);
  mainVideo.onpause = () => clearMediaRecoveryTimer(mainVideo);
  mainVideo.onerror = () => {
    clearMediaRecoveryTimer(mainVideo);
    if (!mainStarted) return;
    logMediaError(mainVideo);
    mainVideo.hidden = true;
    mainControls.hidden = true;
    showMediaFailure(
      mainPlaceholder,
      mainStatusTitle,
      mainStatusText,
      mainActionButton,
      loadMainVideo,
      mainSkipButton,
      "跳过并进入三页界面",
      showTransition
    );
  };
  mainVideo.src = mainVideo.dataset.videoSrc;
  mainVideo.load();
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
  const total = Math.floor(seconds);
  const minutes = Math.floor(total / 60);
  const remaining = total % 60;
  const hours = Math.floor(minutes / 60);
  const displayMinutes = minutes % 60;
  return hours > 0
    ? `${hours}:${String(displayMinutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`
    : `${String(displayMinutes).padStart(2, "0")}:${String(remaining).padStart(2, "0")}`;
}

function initializeVideoControls(video, onEnded, { onPlayRequest, onPlayFailure } = {}) {
  const id = video.id;
  const frame = video.closest(".video-frame");
  const controls = frame.querySelector(".video-controls");
  const toggle = document.querySelector(`[data-player-toggle="${id}"]`);
  const muteToggle = document.querySelector(`[data-player-mute="${id}"]`);
  const volume = document.querySelector(`[data-player-volume="${id}"]`);
  const progress = document.querySelector(`[data-player-progress="${id}"]`);
  const timeline = progress.closest(".player-timeline");
  const currentTime = document.querySelector(`[data-player-current="${id}"]`);
  const durationTime = document.querySelector(`[data-player-duration="${id}"]`);
  const state = { scrubbing: false, wasPlaying: false, seekTarget: null, hideTimer: null, pointerInside: false };

  const scheduleHideControls = (delay = 1100) => {
    window.clearTimeout(state.hideTimer);
    if (video.paused || video.ended) return;
    state.hideTimer = window.setTimeout(() => {
      if (video.paused || video.ended || state.pointerInside || frame.contains(document.activeElement)) return;
      controls.classList.add("controls-hidden");
    }, delay);
  };

  const revealControls = () => {
    window.clearTimeout(state.hideTimer);
    controls.classList.remove("controls-hidden");
    if (!video.paused && !video.ended && !state.pointerInside && !frame.contains(document.activeElement)) {
      scheduleHideControls();
    }
  };

  frame.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "mouse" || event.pointerType === "pen") state.pointerInside = true;
    revealControls();
  });
  frame.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "mouse" || event.pointerType === "pen") {
      state.pointerInside = false;
      scheduleHideControls(850);
    }
  });
  frame.addEventListener("pointermove", (event) => {
    if (event.pointerType !== "touch") revealControls();
  });
  frame.addEventListener("pointerdown", revealControls);
  frame.addEventListener("focusin", revealControls);
  frame.addEventListener("focusout", () => scheduleHideControls(850));
  frame.addEventListener("keydown", revealControls);
  video.addEventListener("click", revealControls);

  const updateToggle = () => {
    const isPlaying = !video.paused && !video.ended;
    toggle.textContent = isPlaying ? "暂停" : "播放";
    toggle.setAttribute("aria-label", `${isPlaying ? "暂停" : "播放"}${id === "mainVideo" ? "主线动画" : "结局视频"}`);
  };

  const updateProgress = () => {
    if (state.scrubbing) return;
    const duration = video.duration;
    const current = video.currentTime;
    progress.value = Number.isFinite(duration) && duration > 0
      ? String(Math.round((current / duration) * Number(progress.max)))
      : "0";
    currentTime.textContent = formatTime(current);
    durationTime.textContent = formatTime(duration);
    progress.setAttribute("aria-valuetext", `${formatTime(current)} / ${formatTime(duration)}`);
    const ratio = Number(progress.value) / Number(progress.max);
    timeline.style.setProperty("--progress-percent", `${ratio * 100}%`);
  };

  const updateVolume = () => {
    muteToggle.textContent = video.muted ? "开启声音" : "静音";
    muteToggle.setAttribute("aria-label", video.muted ? "开启声音" : "静音");
    volume.value = String(Math.round(video.volume * 100));
    volume.setAttribute("aria-valuetext", video.muted ? "静音" : `${Math.round(video.volume * 100)}%`);
  };

  toggle.addEventListener("click", async () => {
    revealControls();
    if (video.paused || video.ended) {
      if (video.ended) video.currentTime = 0;
      if (onPlayRequest) onPlayRequest();
      try {
        await video.play();
      } catch {
        if (!video.error && onPlayFailure) onPlayFailure();
      }
    } else {
      video.pause();
    }
    updateToggle();
  });

  muteToggle.addEventListener("click", () => {
    if (video.muted || video.volume === 0) {
      if (video.volume === 0) video.volume = 0.5;
      video.muted = false;
    } else {
      video.muted = true;
    }
    updateVolume();
  });

  volume.addEventListener("input", () => {
    video.volume = Number(volume.value) / 100;
    video.muted = video.volume === 0;
    updateVolume();
  });

  progress.addEventListener("pointerdown", () => {
    revealControls();
    state.scrubbing = true;
    state.wasPlaying = !video.paused && !video.ended;
    video.pause();
  });

  progress.addEventListener("input", () => {
    const duration = video.duration;
    if (!Number.isFinite(duration) || duration <= 0) return;
    if (!state.scrubbing) {
      state.wasPlaying = !video.paused && !video.ended;
      video.pause();
    }
    state.scrubbing = true;
    state.seekTarget = Math.min(
      (Number(progress.value) / Number(progress.max)) * duration,
      Math.max(0, duration - 0.25)
    );
    currentTime.textContent = formatTime(state.seekTarget);
    progress.setAttribute("aria-valuetext", `${formatTime(state.seekTarget)} / ${formatTime(duration)}`);
    timeline.style.setProperty("--progress-percent", `${(Number(progress.value) / Number(progress.max)) * 100}%`);
  });

  progress.addEventListener("change", () => {
    if (!Number.isFinite(state.seekTarget)) {
      state.scrubbing = false;
      updateProgress();
      return;
    }

    const target = state.seekTarget;
    const resume = state.wasPlaying;
    video.pause();
    let seekFinished = false;
    let seekTimer = null;
    const seekDeadline = Date.now() + 2500;
    const finishSeek = () => {
      if (seekFinished) return;
      const reachedTarget = Math.abs(video.currentTime - target) <= 0.25;
      if ((video.seeking || !reachedTarget) && Date.now() < seekDeadline) {
        seekTimer = window.setTimeout(finishSeek, 100);
        return;
      }

      seekFinished = true;
      state.scrubbing = false;
      state.seekTarget = null;
      video.removeEventListener("seeked", finishSeek);
      window.clearTimeout(seekTimer);
      updateProgress();
      if (resume && reachedTarget && target < video.duration - 1.25) video.play().catch(() => {});
    };

    video.addEventListener("seeked", finishSeek);
    video.currentTime = target;
    seekTimer = window.setTimeout(finishSeek, 700);
  });

  video.addEventListener("emptied", updateProgress);
  video.addEventListener("loadedmetadata", updateProgress);
  video.addEventListener("durationchange", updateProgress);
  video.addEventListener("timeupdate", updateProgress);
  video.addEventListener("seeking", updateProgress);
  video.addEventListener("seeked", updateProgress);
  video.addEventListener("volumechange", updateVolume);
  video.addEventListener("play", () => {
    frame.classList.add("is-playing");
    updateToggle();
    revealControls();
  });
  video.addEventListener("playing", revealControls);
  video.addEventListener("pause", () => {
    window.clearTimeout(state.hideTimer);
    frame.classList.remove("is-playing");
    controls.classList.remove("controls-hidden");
    updateToggle();
  });
  video.addEventListener("ended", () => {
    frame.classList.remove("is-playing");
    controls.classList.remove("controls-hidden");
    if (state.scrubbing || video.seeking) return;
    onEnded();
  });
  updateProgress();
  updateToggle();
  updateVolume();
  controls.classList.add("controls-hidden");
}

function prepareVideo(video, placeholder, title, text, path, action, videoKey, onEnded, simulateLabel) {
  const videoSource = getVideoSource(videoKey);
  video.pause();
  video.preload = "none";
  video.hidden = true;
  placeholder.classList.remove("is-loading");
  placeholder.hidden = false;
  path.textContent = "";
  path.hidden = true;
  action.onclick = null;
  action.hidden = false;
  action.textContent = simulateLabel;
  endingPreviewButton.hidden = true;

  if (!ENDING_PLAYBACK_ENABLED) {
    title.textContent = "结局影像预览";
    text.textContent = "可模拟播放结束以检查后续流程。";
    action.onclick = onEnded;
    return;
  }

  video.dataset.videoSrc = videoSource;
  video.muted = false;
  const controls = endingControls;
  controls.classList.remove("controls-no-audio");

  const requestPlayback = () => {
    showMediaLoading(placeholder, title, text, action, endingPreviewButton);
    video.hidden = false;
    controls.hidden = false;
    let playRequest;
    try {
      playRequest = video.play();
    } catch {
      playRequest = Promise.reject();
    }
    Promise.resolve(playRequest).catch(() => {
      if (video.error) return;
      video.hidden = true;
      controls.hidden = true;
      showMediaPrompt(
        placeholder,
        title,
        text,
        action,
        "点击播放影像",
        requestPlayback,
        endingPreviewButton
      );
    });
  };

  const loadVideo = () => {
    showMediaLoading(placeholder, title, text, action, endingPreviewButton);
    video.pause();
    video.preload = "auto";
    video.src = video.dataset.videoSrc;
    video.load();
    requestPlayback();
  };

  endingPlaybackRequest = loadVideo;
  video.onplaying = () => {
    clearMediaRecoveryTimer(video);
    video.hidden = false;
    controls.hidden = false;
    placeholder.classList.remove("is-loading");
    placeholder.hidden = true;
  };
  video.onwaiting = () => {
    if (!video.paused && !video.ended) {
      showMediaLoading(placeholder, title, text, action, endingPreviewButton);
      watchMediaStall(video, () => {
        showMediaFailure(
          placeholder,
          title,
          text,
          action,
          loadVideo,
          endingPreviewButton,
          simulateLabel,
          onEnded
        );
      });
    }
  };
  video.onstalled = video.onwaiting;
  video.onsuspend = () => clearMediaRecoveryTimer(video);
  video.onloadeddata = () => clearMediaRecoveryTimer(video);
  video.oncanplay = () => clearMediaRecoveryTimer(video);
  video.onpause = () => clearMediaRecoveryTimer(video);
  video.onabort = () => clearMediaRecoveryTimer(video);
  video.onerror = () => {
    clearMediaRecoveryTimer(video);
    logMediaError(video);
    video.hidden = true;
    controls.hidden = true;
    showMediaFailure(
      placeholder,
      title,
      text,
      action,
      loadVideo,
      endingPreviewButton,
      simulateLabel,
      onEnded
    );
  };
  action.onclick = loadVideo;
  endingPreviewButton.onclick = onEnded;
  loadVideo();
}

async function startEnding(key) {
  if (stageTransitioning || endingStartLocked) return;
  const future = futures[key];
  if (!future) return;

  endingStartLocked = true;
  endingFinished = false;
  document.querySelectorAll(".page[data-future]").forEach((page) => {
    page.setAttribute("aria-disabled", "true");
    page.classList.remove("choice-feedback--guardian", "choice-feedback--unknown", "choice-feedback--imbalance");
  });
  const selectedPage = document.querySelector(`[data-future="${key}"]`);
  selectedPage.classList.add(`choice-feedback--${key}`);
  selectedFuture = key;
  futureTitle.textContent = future.title;
  futureEyebrow.textContent = future.eyebrow;
  futureDescription.textContent = future.description;
  selectedPage.setAttribute("aria-pressed", "true");
  document.querySelectorAll(".page[data-future]").forEach((page) => {
    page.classList.remove("choice-feedback--guardian", "choice-feedback--unknown", "choice-feedback--imbalance");
    page.removeAttribute("aria-disabled");
    page.removeAttribute("aria-pressed");
  });
  stageTransitioning = true;
  experience.classList.add("is-transitioning");
  showStage(futureView);
  const stageAnimation = animateStage(futureView, "stage-entering");
  prepareVideo(
    endingVideo,
    endingPlaceholder,
    endingStatusTitle,
    endingStatusText,
    endingMediaPath,
    endingActionButton,
    future.videoKey,
    finishEnding,
    "模拟结局播放结束"
  );
  endingStartLocked = false;
  try {
    await stageAnimation;
  } finally {
    experience.classList.remove("is-transitioning");
    stageTransitioning = false;
  }
}

mainVideo.muted = true;
endingVideo.muted = false;

initializeVideoControls(mainVideo, showTransition, {
  onPlayRequest: () => showMediaLoading(mainPlaceholder, mainStatusTitle, mainStatusText, mainActionButton, mainSkipButton),
  onPlayFailure: requestMainPlayback
});
initializeVideoControls(endingVideo, finishEnding, {
  onPlayRequest: () => showMediaLoading(endingPlaceholder, endingStatusTitle, endingStatusText, endingActionButton, endingPreviewButton),
  onPlayFailure: () => showMediaPrompt(
    endingPlaceholder,
    endingStatusTitle,
    endingStatusText,
    endingActionButton,
    "点击重试播放",
    () => {
      if (endingPlaybackRequest) endingPlaybackRequest();
    },
    endingPreviewButton
  )
});
startMainVideo();
enterBookButton.addEventListener("click", enterBook);
reselectButton.addEventListener("click", returnToBook);
replayButton.addEventListener("click", replayExperience);

document.querySelectorAll(".page[data-future]").forEach((page) => {
  page.addEventListener("click", () => startEnding(page.dataset.future));
});
introStartButton.addEventListener("click", startStory);
leafStartButton.addEventListener("click", openIntroFromCover);
mainActionButton.onclick = startStory;
seedlingButton.addEventListener("click", async () => {
  if (seedlingGrown) return;
  seedlingGrown = true;
  seedlingButton.disabled = true;
  seedlingButton.classList.add("is-growing");
  await waitForAnimation(seedlingButton.querySelector(".seedling-stem"), "seedling-rise", 1250);
  if (completionScreen.hidden) return;
  seedlingButton.classList.remove("is-growing");
  seedlingButton.classList.add("is-grown");
  seedlingResult.hidden = false;
  seedlingButton.setAttribute("aria-label", "嫩芽已长成：下一片叶子，由你决定");
});
showStage(leafIntro);
experience.classList.add("is-intro");
mainVideo.dataset.videoSrc = getVideoSource("main");
