// Serves the site from the repository root the way GitHub Pages does: index.html for folders, 404.html for
// missing pages, and byte ranges (handled by Bun) so the videos can seek. Hidden paths such as .git stay private.
Bun.serve({
	port: process.env.PORT,
	async fetch(request) {
		let path = decodeURIComponent(new URL(request.url).pathname)
		const notFound = () => new Response(Bun.file("404.html"), { status: 404 })
		if (path.split("/").some((part) => part.startsWith("."))) return notFound()
		if (path.endsWith("/")) path += "index.html"
		const file = Bun.file("." + path)
		if (await file.exists()) return new Response(file)
		if (await Bun.file("." + path + "/index.html").exists()) return Response.redirect(path + "/", 301)
		return notFound()
	},
})
