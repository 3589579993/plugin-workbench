"""工作台入口：在上游后端（backend/main.py，不改动）之上挂载网页界面，接口与界面同一个端口。"""
from pathlib import Path

from fastapi.responses import RedirectResponse
from starlette.exceptions import HTTPException
from starlette.staticfiles import StaticFiles

from main import app

DIST = Path(__file__).resolve().parent.parent / "app" / "dist"


class SpaFiles(StaticFiles):
    """前端路由（如 /settings/model）刷新时没有对应文件，统一回到 index.html；接口和静态资源仍返回 404。"""

    async def get_response(self, path, scope):
        try:
            return await super().get_response(path, scope)
        except HTTPException as exc:
            if exc.status_code != 404 or path.startswith(("api/", "assets/")):
                raise
            return await super().get_response("index.html", scope)


if (DIST / "index.html").is_file():
    app.mount("/", SpaFiles(directory=DIST, html=True), name="ui")
else:
    @app.get("/", include_in_schema=False)
    def no_ui():
        return RedirectResponse("/docs")
