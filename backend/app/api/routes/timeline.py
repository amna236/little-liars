from fastapi import APIRouter

from app.api.dependencies import Store
from app.api.presenter import Presenter
from app.api.schemas import public as view

router = APIRouter(prefix="/api/cases/{case_id}", tags=["Timeline"])


@router.get("/timeline", summary="Who was where, according to claims and evidence")
def timeline(case_id: str, store: Store) -> view.Timeline:
    return Presenter(store.snapshot(case_id)).timeline()
