const panels = [
  "s1p1", "s1p2", "s1p3", "s1p4", "s1p5",
  "s2p1", "s2p1_2", "s2p2_1", "s2p2_2", "s2p3", "s2p4_1", "s2p4_2", "s2p5",
  "s3p1", "s3p2", "s3p3", "s3p4", "s3p5", "s3p6", "s3p6_2", "s3p7"
];
const thoughtOverlayNames = ["ai", "kom", "gd", "id", "web"];
const thoughtFieldLabels = ["AI", "kommunikation", "grafisk design", "interaktionsdesign", "webbdesign"];
const audioSources = {
  thinking: "assets/audio/thinking.mp3",
  type: "assets/audio/type.mp3",
  haptic: "assets/audio/haptic.mp3",
  inhale: "assets/audio/inhale.mp3",
  exhale: "assets/audio/exhale.mp3"
};
const audioCueByScene = {
  s1p3: "thinking",
  s1p5: "type",
  phone_2: "haptic",
  inhale: "inhale",
  exhale: "exhale"
};
const BREATH_PANEL = "s3p6_2";
const BREATH_DURATION = 1500;
const BREATH_SCORE_AT = 0.95;
const audioPlayers = {};
const thoughtImages = [...document.querySelectorAll(".thought-image")];
const thoughtHotspots = [...document.querySelectorAll(".thought-hotspot")];
const landingButton = document.getElementById("landingButton");
const comicFrame = document.getElementById("comicFrame");
const comicImage = document.getElementById("comicImage");
const comicPages = [...document.querySelectorAll(".comic-page")];
const storyTextPanels = [...document.querySelectorAll(".story-text-panel")];
const selectedField = document.getElementById("selectedField");
const ending = document.getElementById("ending");
const homeButton = document.getElementById("homeButton");
const selectedThoughtOverlay = document.getElementById("selectedThoughtOverlay");
const searchButtonOverlay = document.getElementById("searchButtonOverlay");
const searchButtonHotspot = document.getElementById("searchButtonHotspot");
const proceedOverlay = document.getElementById("proceedOverlay");
const previousOverlay = document.getElementById("previousOverlay");
const confirmOverlay = document.getElementById("confirmOverlay");
const panelOverlay = document.getElementById("panelOverlay");
const cancelOverlay = document.getElementById("cancelOverlay");
const proceedHotspot = document.getElementById("proceedHotspot");
const previousHotspot = document.getElementById("previousHotspot");
const confirmHotspot = document.getElementById("confirmHotspot");
const panelHotspot = document.getElementById("panelHotspot");
const cancelHotspot = document.getElementById("cancelHotspot");
const breathCharger = document.getElementById("breathCharger");
const breathRing = document.getElementById("breathRing");
const breathBall = document.getElementById("breathBall");
const breathCountDisplay = document.getElementById("breathCount");
let panelIndex = 0;
let thoughtSelected = false;
let selectedThoughtIndex = 0;
let breathHeld = false;
let activeBreathInput = null;
let breathCanScore = false;
let breathCount = 0;
let breathLevel = 0;
let lastBreathFrame = null;
let breathAnimationFrame = null;
let finalBreathTimer = null;
let activeAudioCue = null;
let searchTransitionPending = false;
let confirmTransitionPending = false;
let panelTransitionTimer = null;

const thoughtCancelPositions = [
  [40.5, 1.5],
  [42.5, 17.5],
  [22.5, 0.5],
  [82.5, 0.5],
  [85.5, 20]
];

function currentPanel() {
  return panels[panelIndex];
}

function updateEndingScrollFade() {
  const hasMoreContent =
    ending.scrollHeight > ending.clientHeight &&
    ending.scrollTop + ending.clientHeight < ending.scrollHeight - 1;
  ending.classList.toggle("has-more", ending.classList.contains("visible") && hasMoreContent);
}

function updateBreathBall(now) {
  const near = Math.max(0, 1 - Math.min(breathLevel, 1 - breathLevel) / 0.15);
  const strength = breathLevel > 0.5 ? near * 0.5 : near;
  const time = now / 1000;
  const radius = (index) =>
    `${50 + strength * 4.5 * Math.sin(time * (4 + index % 3) + index * 1.9)}%`;
  breathBall.style.borderRadius =
    `${radius(0)} ${radius(1)} ${radius(2)} ${radius(3)} / ` +
    `${radius(4)} ${radius(5)} ${radius(6)} ${radius(7)}`;
  const squish = strength * 0.015 * Math.sin(time * 6);
  const scale = 0.15 + breathLevel * 0.85;
  breathBall.style.transform = `scale(${scale * (1 + squish)}, ${scale * (1 - squish)})`;
}

function animateBreath(now) {
  breathAnimationFrame = null;
  if (currentPanel() !== BREATH_PANEL) {
    lastBreathFrame = null;
    return;
  }

  const step = lastBreathFrame === null ? 0 : (now - lastBreathFrame) / BREATH_DURATION;
  lastBreathFrame = now;
  let finalBreathScored = false;

  if (breathCount < 3) {
    if (breathHeld) {
      breathLevel = 1 - Math.max(0, Math.sqrt(1 - breathLevel) - step) ** 2;
    } else {
      breathLevel = Math.max(0, Math.sqrt(breathLevel) - step) ** 2;
    }

    if (breathHeld && breathCanScore && breathLevel >= BREATH_SCORE_AT) {
      breathCanScore = false;
      breathCount += 1;
      breathCountDisplay.textContent = `${breathCount}/3`;
      breathRing.setAttribute("aria-disabled", String(breathCount >= 3));
      finalBreathScored = breathCount === 3;
    }

    if (breathCount < 3 || finalBreathScored) {
      updateBreathBall(now);
    }
  } else if (!breathHeld && breathLevel > 0) {
    breathLevel = Math.max(0, Math.sqrt(breathLevel) - step) ** 2;
    updateBreathBall(now);
  }

  if (breathCount < 3 || (!breathHeld && breathLevel > 0)) {
    breathAnimationFrame = window.requestAnimationFrame(animateBreath);
  }
}

function updateBreathAnimation(panel) {
  breathCharger.classList.toggle("visible", panel === BREATH_PANEL);
  if (panel === BREATH_PANEL && breathAnimationFrame === null) {
    lastBreathFrame = null;
    breathAnimationFrame = window.requestAnimationFrame(animateBreath);
  } else if (panel !== BREATH_PANEL && breathAnimationFrame !== null) {
    window.cancelAnimationFrame(breathAnimationFrame);
    breathAnimationFrame = null;
    lastBreathFrame = null;
  }
}

function resetBreathState() {
  window.clearTimeout(finalBreathTimer);
  finalBreathTimer = null;
  breathHeld = false;
  activeBreathInput = null;
  breathCanScore = false;
  breathCount = 0;
  breathLevel = 0;
  lastBreathFrame = null;
  breathCountDisplay.textContent = "0/3";
  breathRing.setAttribute("aria-disabled", "false");
  breathRing.setAttribute("aria-pressed", "false");
  breathBall.style.borderRadius = "50%";
  breathBall.style.transform = "scale(0.15)";
}

function startFinalBreathTimer() {
  if (breathCount !== 3 || finalBreathTimer !== null) {
    return;
  }

  finalBreathTimer = window.setTimeout(() => {
    finalBreathTimer = null;
    if (currentPanel() === BREATH_PANEL && breathCount === 3 && !breathHeld) {
      panelIndex += 1;
      updateView();
    }
  }, 3000);
}

function pressBreath(input) {
  if (currentPanel() !== BREATH_PANEL || breathCount >= 3 || breathHeld) {
    return;
  }

  breathHeld = true;
  activeBreathInput = input;
  breathCanScore = breathLevel === 0;
  breathRing.setAttribute("aria-pressed", "true");
  updateView();
}

function releaseBreath(input) {
  if (!breathHeld || activeBreathInput !== input) {
    return;
  }

  breathHeld = false;
  activeBreathInput = null;
  breathRing.setAttribute("aria-pressed", "false");
  updateView();
  startFinalBreathTimer();
}

function getCaptionEdgeCenter(textPanel, edge) {
  const rect = textPanel.getBoundingClientRect();
  const transform = new DOMMatrixReadOnly(getComputedStyle(textPanel).transform);
  const verticalOffset = edge === "bottom"
    ? textPanel.offsetHeight / 2
    : -textPanel.offsetHeight / 2;
  return rect.left + rect.width / 2 + transform.c * verticalOffset;
}

function getCaptionGeometry(textPanel, pageRect) {
  const rect = textPanel.getBoundingClientRect();
  const styles = getComputedStyle(textPanel);
  const transform = new DOMMatrixReadOnly(styles.transform);
  const borderInset = 2.5;
  const halfWidth = Number.parseFloat(styles.width) / 2;
  const topCenterX = getCaptionEdgeCenter(textPanel, "top") +
    transform.c * borderInset - pageRect.left;
  const bottomCenterX = getCaptionEdgeCenter(textPanel, "bottom") -
    transform.c * borderInset - pageRect.left;
  const top = rect.top - pageRect.top + borderInset;
  const bottom = rect.bottom - pageRect.top - borderInset;

  return {
    topLeft: { x: topCenterX - halfWidth + borderInset, y: top },
    topRight: { x: topCenterX + halfWidth - borderInset, y: top },
    topCenter: { x: topCenterX, y: top },
    bottomLeft: { x: bottomCenterX - halfWidth + borderInset, y: bottom },
    bottomRight: { x: bottomCenterX + halfWidth - borderInset, y: bottom },
    bottomCenter: { x: bottomCenterX, y: bottom }
  };
}

function createCaptionStackShape(page, textPanels, pageRect) {
  const geometry = textPanels.map((textPanel) => getCaptionGeometry(textPanel, pageRect));
  const upperTailHalfWidth = 11;
  const lowerTailHalfWidth = 9;
  const commands = [
    `M ${geometry[0].topLeft.x},${geometry[0].topLeft.y}`,
    `L ${geometry[0].topRight.x},${geometry[0].topRight.y}`
  ];

  geometry.forEach((current, index) => {
    commands.push(`L ${current.bottomRight.x},${current.bottomRight.y}`);
    if (index < geometry.length - 1) {
      const next = geometry[index + 1];
      commands.push(
        `L ${current.bottomCenter.x + upperTailHalfWidth},${current.bottomCenter.y}`,
        `L ${next.topCenter.x + lowerTailHalfWidth},${next.topCenter.y}`,
        `L ${next.topRight.x},${next.topRight.y}`
      );
    }
  });

  const last = geometry[geometry.length - 1];
  commands.push(`L ${last.bottomLeft.x},${last.bottomLeft.y}`);
  for (let index = geometry.length - 1; index >= 0; index -= 1) {
    const current = geometry[index];
    commands.push(`L ${current.topLeft.x},${current.topLeft.y}`);
    if (index > 0) {
      const previous = geometry[index - 1];
      commands.push(
        `L ${current.topCenter.x - lowerTailHalfWidth},${current.topCenter.y}`,
        `L ${previous.bottomCenter.x - upperTailHalfWidth},${previous.bottomCenter.y}`,
        `L ${previous.bottomLeft.x},${previous.bottomLeft.y}`
      );
    }
  }
  commands.push("Z");

  const shape = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  shape.classList.add("caption-stack-shape");
  shape.setAttribute("aria-hidden", "true");
  shape.setAttribute("viewBox", `0 0 ${pageRect.width} ${pageRect.height}`);
  shape.setAttribute("preserveAspectRatio", "none");
  const outline = document.createElementNS("http://www.w3.org/2000/svg", "path");
  outline.setAttribute("d", commands.join(" "));
  outline.setAttribute("fill", "var(--paper)");
  outline.setAttribute("stroke", "var(--ink)");
  outline.setAttribute("stroke-width", "5");
  outline.setAttribute("stroke-linejoin", "miter");
  shape.append(outline);
  page.append(shape);
}

function stackStoryTextPanels() {
  const page = comicPages.find((comicPage) => comicPage.dataset.panel === currentPanel());
  if (!page) {
    throw new Error(`Missing comic page section: ${currentPanel()}`);
  }

  comicPages.forEach((comicPage) => {
    comicPage.querySelectorAll(".caption-stack-shape").forEach((shape) => shape.remove());
    comicPage.querySelectorAll(".story-text-panel.caption-connected").forEach((textPanel) => {
      textPanel.classList.remove("caption-connected");
    });
  });
  const positionClasses = ["top-left", "top-center", "top-right", "bottom-left", "bottom-center", "bottom-right"];
  const stackGap = 16;
  const proceedGap = 18;
  const pageRect = page.getBoundingClientRect();

  positionClasses.forEach((positionClass) => {
    const textPanels = [...page.querySelectorAll(`.story-text-panel.${positionClass}`)];
    textPanels.forEach((textPanel) => {
      textPanel.style.removeProperty("top");
      textPanel.style.removeProperty("bottom");
    });

    const positionStack = () => {
      for (let index = 1; index < textPanels.length; index += 1) {
        const previousPanel = textPanels[index - 1];
        const textPanel = textPanels[index];
        const previousRect = previousPanel.getBoundingClientRect();
        const panelRect = textPanel.getBoundingClientRect();
        const transformOverflow = (panelRect.height - textPanel.offsetHeight) / 2;
        const top = previousRect.bottom - pageRect.top + stackGap + transformOverflow;
        textPanel.style.top = `${top}px`;
        textPanel.style.bottom = "auto";
      }
    };
    positionStack();

    if (textPanels.length > 1 && positionClass.startsWith("bottom-") &&
        proceedHotspot.classList.contains("visible")) {
      const lastPanelRect = textPanels[textPanels.length - 1].getBoundingClientRect();
      const proceedRect = proceedHotspot.getBoundingClientRect();
      const overlapsProceedHorizontally =
        lastPanelRect.left < proceedRect.right && lastPanelRect.right > proceedRect.left;
      const overflow = lastPanelRect.bottom - (proceedRect.top - proceedGap);

      if (overlapsProceedHorizontally && overflow > 0) {
        const firstPanelRect = textPanels[0].getBoundingClientRect();
        const top = firstPanelRect.top - pageRect.top - overflow;
        textPanels[0].style.top = `${top}px`;
        textPanels[0].style.bottom = "auto";
        positionStack();
      }
    }

    if (textPanels.length > 1) {
      textPanels.forEach((textPanel) => textPanel.classList.add("caption-connected"));
      createCaptionStackShape(page, textPanels, pageRect);
    }
  });
}

function playAudioCue(cue) {
  if (cue === activeAudioCue) {
    return;
  }
  activeAudioCue = cue;
  if (!cue) {
    return;
  }

  let audio = audioPlayers[cue];
  if (!audio) {
    audio = new Audio(audioSources[cue]);
    audioPlayers[cue] = audio;
  }
  audio.currentTime = 0;
  audio.play().catch((error) => {
    console.error(`Unable to play ${cue} audio:`, error);
  });
}

landingButton.addEventListener("click", () => {
  document.body.classList.add("started");
  updateView();
});

function updateView() {
  const panel = currentPanel();
  updateBreathAnimation(panel);
  const hasProceed = ![
    "s1p3", "s1p4", "s2p1", "s2p1_2", "s2p2_1", "s2p4_1", BREATH_PANEL, "s3p7"
  ].includes(panel);
  proceedOverlay.classList.toggle("visible", hasProceed);
  proceedHotspot.classList.toggle("visible", hasProceed);
  selectedField.textContent = thoughtFieldLabels[selectedThoughtIndex];
  storyTextPanels.forEach((textPanel) => {
    textPanel.classList.toggle("visible", textPanel.closest(".comic-page")?.dataset.panel === panel);
  });
  stackStoryTextPanels();
  comicFrame.classList.toggle("search-only", panel === "s1p4");
  comicFrame.classList.remove("thought-hovering");
  thoughtImages.forEach((image) => image.classList.remove("hovered"));
  const imageName = panel === BREATH_PANEL
    ? breathHeld
      ? "inhale"
      : breathCount > 0
        ? "exhale"
        : "neutral"
    : panel;
  comicImage.src = `assets/img/${imageName}.png`;
  comicImage.alt = `Comic panel ${imageName}`;
  const overlayName = thoughtOverlayNames[selectedThoughtIndex];
  selectedThoughtOverlay.src = `assets/img/${overlayName}.png`;
  selectedThoughtOverlay.alt = `${overlayName} overlay`;
  selectedThoughtOverlay.classList.toggle("visible", panel === "s1p4");
  searchButtonOverlay.classList.toggle("visible", panel === "s1p4");
  searchButtonHotspot.classList.toggle("visible", panel === "s1p4");
  const specialPanel = {
    s2p1: "phone_1",
    s2p1_2: "phone_2",
    s2p2_1: "mail_1",
    s2p4_1: "mail_1"
  }[panel];
  playAudioCue(audioCueByScene[imageName] || audioCueByScene[specialPanel] || null);
  panelOverlay.classList.toggle("visible", Boolean(specialPanel));
  panelOverlay.classList.toggle("phone-overlay", panel === "s2p1_2");
  panelOverlay.classList.toggle("mail-overlay", panel === "s2p2_1");
  if (specialPanel) {
    panelOverlay.src = `assets/img/${specialPanel}.png`;
  } else {
    panelOverlay.removeAttribute("src");
  }
  panelOverlay.alt = specialPanel ? `${specialPanel} overlay` : "";
  const hasPanelButton = ["s2p1_2", "s2p2_1", "s2p4_1"].includes(panel);
  panelHotspot.classList.toggle("visible", hasPanelButton);
  panelHotspot.classList.toggle("phone-hotspot", panel === "s2p1_2");
  panelHotspot.classList.toggle("mail-hotspot", panel === "s2p2_1" || panel === "s2p4_1");
  panelHotspot.setAttribute("aria-label", panel === "s2p1_2" ? "Open phone" : "Open mail");
  const hasPrevious = panelIndex > 0 && panel !== "s3p7";
  previousOverlay.classList.toggle("visible", hasPrevious);
  previousOverlay.classList.toggle("disabled", panelIndex === 0);
  previousHotspot.classList.toggle("visible", hasPrevious);
  previousHotspot.disabled = !hasPrevious;
  const hasSelectedThought = panel === "s1p3" && thoughtSelected;
  confirmOverlay.classList.toggle("visible", hasSelectedThought);
  confirmHotspot.classList.toggle("visible", hasSelectedThought);
  cancelOverlay.style.left = `${thoughtCancelPositions[selectedThoughtIndex][0]}%`;
  cancelOverlay.style.top = `${thoughtCancelPositions[selectedThoughtIndex][1]}%`;
  cancelHotspot.style.left = `${thoughtCancelPositions[selectedThoughtIndex][0] - 0.25}%`;
  cancelHotspot.style.top = `${thoughtCancelPositions[selectedThoughtIndex][1] - 0.35}%`;
  cancelOverlay.style.display = hasSelectedThought ? "block" : "none";
  cancelHotspot.classList.toggle("visible", hasSelectedThought);
  if (panel !== "s1p4") {
    searchButtonOverlay.classList.remove("hovered", "pressed");
    searchTransitionPending = false;
  }
  if (panel !== "s1p3") {
    confirmOverlay.classList.remove("hovered", "pressed");
    confirmTransitionPending = false;
  }
  window.clearTimeout(panelTransitionTimer);
  if (panel === "s2p1") {
    panelTransitionTimer = window.setTimeout(() => {
      if (currentPanel() === "s2p1") {
        goToPanel("s2p1_2");
      }
    }, 3000);
  }
  ending.classList.toggle("visible", panel === "s3p7");
  if (panel === "s3p7") {
    ending.scrollTop = 0;
  }
  updateEndingScrollFade();
  comicImage.classList.toggle("fading-out", panel === "s3p7");

  thoughtImages.forEach((image, index) => {
    image.classList.toggle(
      "visible",
      panel === "s1p3"
    );
    image.classList.toggle("unselected", hasSelectedThought && index !== selectedThoughtIndex);
  });
  thoughtHotspots.forEach((hotspot) => {
    const isSelectedThought = Number(hotspot.dataset.thoughtIndex) === selectedThoughtIndex;
    hotspot.classList.toggle("visible", panel === "s1p3" && !thoughtSelected);
    hotspot.disabled = thoughtSelected && isSelectedThought;
  });
}

function advance() {
  if (currentPanel() === "s1p3" || currentPanel() === "s1p4" ||
      currentPanel() === "s2p1" || currentPanel() === "s2p1_2" ||
      currentPanel() === "s2p2_1" || currentPanel() === BREATH_PANEL ||
      currentPanel() === "s3p7") {
    return;
  }
  if (panelIndex < panels.length - 1) {
    panelIndex += 1;
    thoughtSelected = false;
  }
  updateView();
}

function goToPanel(panel) {
  const targetIndex = panels.indexOf(panel);
  if (targetIndex === -1) {
    throw new Error(`Unknown comic panel: ${panel}`);
  }
  panelIndex = targetIndex;
  thoughtSelected = false;
  updateView();
}

function continueFromSearchButton() {
  if (currentPanel() !== "s1p4" || searchTransitionPending) {
    return;
  }

  searchTransitionPending = true;
  searchButtonOverlay.classList.remove("hovered");
  searchButtonOverlay.classList.add("pressed");
  window.setTimeout(() => {
    if (currentPanel() === "s1p4") {
      panelIndex += 1;
      thoughtSelected = false;
      updateView();
    }
    searchTransitionPending = false;
  }, 160);
}

function continueFromConfirmButton() {
  if (currentPanel() !== "s1p3" || !thoughtSelected || confirmTransitionPending) {
    return;
  }
  confirmTransitionPending = true;
  confirmOverlay.classList.remove("hovered");
  confirmOverlay.classList.add("pressed");
  window.setTimeout(() => {
    if (currentPanel() === "s1p3" && thoughtSelected) {
      panelIndex += 1;
      thoughtSelected = false;
      updateView();
    }
    confirmTransitionPending = false;
  }, 160);
}

function goBack() {
  if (panelIndex > 0) {
    if (currentPanel() === BREATH_PANEL || panels[panelIndex - 1] === BREATH_PANEL) {
      resetBreathState();
    }
    panelIndex -= 1;
    thoughtSelected = false;
    updateView();
  }
}

function returnToLanding() {
  panelIndex = 0;
  thoughtSelected = false;
  selectedThoughtIndex = 0;
  resetBreathState();
  window.clearTimeout(panelTransitionTimer);
  panelTransitionTimer = null;
  document.body.classList.remove("started");
  updateView();
}

thoughtHotspots.forEach((hotspot) => {
  const thoughtImage = thoughtImages[Number(hotspot.dataset.thoughtIndex)];
  const setHovered = (hovered) => {
    thoughtImage.classList.toggle("hovered", hovered);
    comicFrame.classList.toggle("thought-hovering", hovered);
  };
  hotspot.addEventListener("pointerenter", () => setHovered(true));
  hotspot.addEventListener("pointerleave", () => setHovered(false));
  hotspot.addEventListener("focus", () => setHovered(true));
  hotspot.addEventListener("blur", () => setHovered(false));
  hotspot.addEventListener("click", (event) => {
    event.stopPropagation();
    selectedThoughtIndex = Number(hotspot.dataset.thoughtIndex);
    thoughtSelected = true;
    updateView();
  });
});
searchButtonHotspot.addEventListener("pointerenter", () => searchButtonOverlay.classList.add("hovered"));
searchButtonHotspot.addEventListener("pointerleave", () => searchButtonOverlay.classList.remove("hovered"));
searchButtonHotspot.addEventListener("focus", () => searchButtonOverlay.classList.add("hovered"));
searchButtonHotspot.addEventListener("blur", () => searchButtonOverlay.classList.remove("hovered"));
searchButtonHotspot.addEventListener("click", (event) => {
  event.stopPropagation();
  continueFromSearchButton();
});
[proceedOverlay, previousOverlay, confirmOverlay, panelOverlay].forEach((overlay) => {
  const hotspot = overlay === proceedOverlay
    ? proceedHotspot
    : overlay === previousOverlay
      ? previousHotspot
      : overlay === confirmOverlay
        ? confirmHotspot
        : panelHotspot;
  hotspot.addEventListener("pointerenter", () => overlay.classList.add("hovered"));
  hotspot.addEventListener("pointerleave", () => overlay.classList.remove("hovered"));
  hotspot.addEventListener("focus", () => overlay.classList.add("hovered"));
  hotspot.addEventListener("blur", () => overlay.classList.remove("hovered"));
});
proceedHotspot.addEventListener("click", advance);
previousHotspot.addEventListener("click", goBack);
confirmHotspot.addEventListener("click", continueFromConfirmButton);
panelHotspot.addEventListener("click", () => {
  if (currentPanel() === "s2p1_2") {
    goToPanel("s2p2_1");
  } else if (currentPanel() === "s2p2_1") {
    goToPanel("s2p2_2");
  } else if (currentPanel() === "s2p4_1") {
    advance();
  }
});
cancelHotspot.addEventListener("click", () => {
  thoughtSelected = false;
  updateView();
});
homeButton.addEventListener("click", (event) => {
  event.stopPropagation();
  returnToLanding();
});

breathRing.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || currentPanel() !== BREATH_PANEL) {
    return;
  }
  event.preventDefault();
  breathRing.setPointerCapture(event.pointerId);
  pressBreath("pointer");
});
["pointerup", "pointercancel", "lostpointercapture"].forEach((eventName) => {
  breathRing.addEventListener(eventName, () => releaseBreath("pointer"));
});
breathRing.addEventListener("contextmenu", (event) => event.preventDefault());

document.addEventListener("keydown", (event) => {
  if (event.code === "Space" && currentPanel() === BREATH_PANEL) {
    event.preventDefault();
    if (!event.repeat) {
      pressBreath("keyboard");
    }
  } else if (event.code === "ArrowRight" && document.body.classList.contains("started")) {
    advance();
  } else if (event.code === "ArrowLeft" && document.body.classList.contains("started")) {
    goBack();
  }
});

document.addEventListener("keyup", (event) => {
  if (event.code === "Space" && activeBreathInput === "keyboard") {
    event.preventDefault();
    releaseBreath("keyboard");
  }
});

window.addEventListener("blur", () => {
  if (activeBreathInput) {
    releaseBreath(activeBreathInput);
  }
});

ending.addEventListener("scroll", updateEndingScrollFade, { passive: true });
window.addEventListener("resize", () => {
  stackStoryTextPanels();
  updateEndingScrollFade();
});

updateView();
