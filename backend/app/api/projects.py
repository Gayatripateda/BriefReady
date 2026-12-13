import secrets

from fastapi import APIRouter, Depends, HTTPException

from app.api.auth import get_current_account
from app.schemas import (
    AccountResponse,
    ProjectResponse,
    ProjectWriteRequest,
    ShareLinkResponse,
    SharedBriefResponse,
)
from app.storage import (
    create_project as store_project,
    delete_project as delete_stored_project,
    get_project,
    get_shared_project,
    list_projects,
    set_project_share,
    update_project as update_stored_project,
)

router = APIRouter(prefix="/api", tags=["Projects"])


def _project_title(workspace: dict) -> str:
    return workspace["brief"]["projectName"].strip() or "Untitled project"


def _project_response(project: dict) -> ProjectResponse:
    return ProjectResponse(**project)


@router.get("/projects", response_model=list[ProjectResponse])
def get_projects(
    account: AccountResponse = Depends(get_current_account),
) -> list[ProjectResponse]:
    return [_project_response(item) for item in list_projects(account.id)]


@router.post("/projects", response_model=ProjectResponse, status_code=201)
def create_project(
    request: ProjectWriteRequest,
    account: AccountResponse = Depends(get_current_account),
) -> ProjectResponse:
    workspace = request.workspace.model_dump(mode="json")
    project = store_project(
        account.id,
        _project_title(workspace),
        workspace,
    )
    return _project_response(project)


@router.get("/projects/{project_id}", response_model=ProjectResponse)
def read_project(
    project_id: str,
    account: AccountResponse = Depends(get_current_account),
) -> ProjectResponse:
    project = get_project(account.id, project_id)
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found.")
    return _project_response(project)


@router.put("/projects/{project_id}", response_model=ProjectResponse)
def update_project(
    project_id: str,
    request: ProjectWriteRequest,
    account: AccountResponse = Depends(get_current_account),
) -> ProjectResponse:
    workspace = request.workspace.model_dump(mode="json")
    project = update_stored_project(
        account.id,
        project_id,
        _project_title(workspace),
        workspace,
    )
    if project is None:
        raise HTTPException(status_code=404, detail="Project not found.")
    return _project_response(project)


@router.delete("/projects/{project_id}", status_code=204)
def delete_project(
    project_id: str,
    account: AccountResponse = Depends(get_current_account),
) -> None:
    if not delete_stored_project(account.id, project_id):
        raise HTTPException(status_code=404, detail="Project not found.")


@router.post(
    "/projects/{project_id}/share",
    response_model=ShareLinkResponse,
)
def create_share_link(
    project_id: str,
    account: AccountResponse = Depends(get_current_account),
) -> ShareLinkResponse:
    token = secrets.token_urlsafe(32)
    if not set_project_share(account.id, project_id, token):
        raise HTTPException(status_code=404, detail="Project not found.")
    return ShareLinkResponse(share_token=token)


@router.delete("/projects/{project_id}/share", status_code=204)
def revoke_share_link(
    project_id: str,
    account: AccountResponse = Depends(get_current_account),
) -> None:
    if not set_project_share(account.id, project_id, None):
        raise HTTPException(status_code=404, detail="Project not found.")


@router.get("/shared/{share_token}", response_model=SharedBriefResponse)
def read_shared_brief(share_token: str) -> SharedBriefResponse:
    project = get_shared_project(share_token)
    if project is None:
        raise HTTPException(status_code=404, detail="Shared brief not found.")
    workspace = project["workspace"]
    return SharedBriefResponse(
        title=project["title"],
        updatedAt=project["updatedAt"],
        brief=workspace["brief"],
        deliverables=workspace["deliverables"],
        reviewStatus=workspace["reviewStatus"],
    )
