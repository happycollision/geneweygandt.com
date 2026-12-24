// Only one thing plays at a time.
document.addEventListener("play", (e) => stopOthers(e.target), true)
function stopOthers(current) {
	document.querySelectorAll("video, audio").forEach((m) => m !== current && m.pause())
	document.querySelectorAll(".yt iframe").forEach((f) => f !== current && f.remove())
}

// A video whose spot on the page is under 700px wide opens in a large player over the page, as long as
// the window has room to show it at least a quarter bigger. On phones it already fills the width, so it plays in place.
const small = (width) => width < 700 && Math.min(innerWidth, innerHeight * 16 / 9) > width * 1.25
const player = document.createElement("dialog")
player.className = "player"
player.autofocus = true
player.innerHTML = '<div><header><h2 id="playing"></h2><button type="button">Close</button></header></div>'
player.setAttribute("aria-labelledby", "playing")
document.body.append(player)
let putBack
function enlarge(media, title, onClose) {
	stopOthers(media)
	player.querySelector("h2").textContent = title
	player.firstChild.append(media)
	putBack = onClose
	player.showModal()
}
player.addEventListener("click", (e) => { if (e.target === player || e.target.closest("button")) player.close() })
player.addEventListener("close", () => putBack())

// Home page: opening a row plays it, closing it stops it.
document.querySelectorAll("details").forEach((d) => {
	const media = d.querySelector("video, audio")
	if (media.matches("video")) d.querySelector("summary").addEventListener("click", (e) => {
		// The closed row has no size to measure, so open it for a moment.
		if (d.open) return
		const spot = media.parentElement
		d.open = true
		const width = media.offsetWidth
		d.open = false
		if (!small(width)) return
		e.preventDefault()
		enlarge(media, media.getAttribute("aria-label"), () => { media.pause(); spot.append(media) })
		media.play()
		media.focus()
	})
	d.addEventListener("toggle", () => { if (d.contains(media)) d.open ? media.play() : media.pause() })
})

// Voice-over demos: a play button and a waveform drawn from the recording itself (peaks.js).
const clock = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0")
document.querySelectorAll(".demo").forEach((demo) => {
	const audio = demo.querySelector("audio")
	const button = demo.querySelector("button")
	const seek = demo.querySelector("input")
	const time = demo.querySelector(".time")
	const length = Number(seek.max)
	const total = clock(Math.round(length))
	const peaks = window.PEAKS[demo.dataset.demo]
	const bars = peaks.map((p, i) => `<rect x="${i + 0.2}" y="${50 - p * 48}" width=".6" height="${p * 96}"/>`).join("")
	const svg = (cls) => `<svg class="${cls}" viewBox="0 0 ${peaks.length} 100" preserveAspectRatio="none" aria-hidden="true">${bars}</svg>`
	seek.insertAdjacentHTML("beforebegin", svg("bars") + svg("bars played"))
	const show = (t) => {
		demo.style.setProperty("--p", (t / length) * 100 + "%")
		seek.value = t
		seek.setAttribute("aria-valuetext", clock(t) + " of " + total)
		time.textContent = clock(t) + " / " + total
	}
	const state = () => {
		demo.classList.toggle("playing", !audio.paused)
		button.setAttribute("aria-label", audio.paused ? "Play" : "Pause")
	}
	button.addEventListener("click", () => (audio.paused ? audio.play() : audio.pause()))
	seek.addEventListener("input", () => { audio.currentTime = Number(seek.value); show(Number(seek.value)) })
	audio.addEventListener("timeupdate", () => show(audio.currentTime))
	audio.addEventListener("ended", () => { audio.currentTime = 0; show(0) })
	audio.addEventListener("play", state)
	audio.addEventListener("pause", state)
	show(0)
	state()
})

// Theatre page: the role photos advance every six seconds. The pointer resting on them holds the
// show; a click, swipe or keyboard focus pauses it until the photos have scrolled out of view.
const strip = document.querySelector(".roles")
if (strip) {
	const roles = [...strip.children]
	const still = matchMedia("(prefers-reduced-motion: reduce)").matches
	let current = 0, playing = !still, hovering = false, visible = false, timer, moved = 0
	const mark = (i) => { current = i; roles.forEach((r, n) => r.setAttribute("aria-pressed", n === i)) }
	const open = (i) => {
		mark(i)
		moved = performance.now()
		// On phones the photos sit in a sideways scroller. Elsewhere there is nothing to scroll.
		strip.scrollTo({ left: roles[i].offsetLeft - (strip.clientWidth - roles[i].offsetWidth) / 2, behavior: still ? "auto" : "smooth" })
	}
	const update = () => {
		clearInterval(timer)
		if (playing && !hovering && visible) timer = setInterval(() => open((current + 1) % roles.length), 6000)
	}
	const pause = () => { playing = false; update() }
	roles.forEach((r, i) => r.addEventListener("click", () => { pause(); open(i) }))
	strip.addEventListener("focusin", pause)
	strip.addEventListener("pointerenter", (e) => { hovering = e.pointerType === "mouse"; update() })
	strip.addEventListener("pointerleave", () => { hovering = false; update() })
	strip.addEventListener("touchstart", () => { moved = 0 }, { passive: true })
	addEventListener("resize", () => { moved = performance.now() })
	strip.addEventListener("scroll", () => {
		if (performance.now() - moved < 1500) return
		const middle = strip.scrollLeft + strip.clientWidth / 2
		mark(roles.findIndex((r) => r.offsetLeft + r.offsetWidth + 4 > middle))
		pause()
	})
	new IntersectionObserver((entries) => {
		const e = entries.at(-1)
		visible = e.intersectionRatio >= 0.4
		if (!e.isIntersecting) playing = !still
		update()
	}, { threshold: [0, 0.4] }).observe(strip)
	update()
}

// Theatre page: YouTube loads only when someone presses play.
document.querySelectorAll(".yt").forEach((link) => link.addEventListener("click", (e) => {
	if (e.ctrlKey || e.metaKey || e.shiftKey) return
	e.preventDefault()
	const frame = document.createElement("iframe")
	frame.src = "https://www.youtube-nocookie.com/embed/" + link.dataset.id + "?autoplay=1&rel=0&start=" + link.dataset.start
	frame.title = link.getAttribute("aria-label").replace("Play ", "")
	frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"
	frame.referrerPolicy = "strict-origin-when-cross-origin"
	if (small(link.offsetWidth)) return enlarge(frame, frame.title, () => frame.remove())
	stopOthers(frame)
	link.append(frame)
	frame.focus()
}))
