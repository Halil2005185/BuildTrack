import { AppError } from "../utils/AppError";
import { TokenPayload } from "../utils/jwt";
import { Project } from "../types/project.types";
import * as itemRepo from "../repositories/costItem.repository";
import { getProject, canEdit } from "./project.service";
import { findProjectById } from "../repositories/project.repository";
import { CreateItemInput, UpdateItemInput } from "../validators/costItem.validator";

function buildSummary(project: Project, itemCount: number) {
    return {
        itemCount,
        estimatedCost: project.estimated_cost,                                       
        contingencyRate: project.contingency,                                        
        contingencyAmount: +(project.budget - project.estimated_cost).toFixed(2),    
        budget: project.budget,                                                      
    };
}

async function getEditableProject(user: TokenPayload, projectId: string) {
    const project = await getProject(user, projectId); 
    if (!canEdit(user, project)) {
        throw new AppError("You do not have permission to edit this project", 403);
    }
    return project;
}

async function freshSummary(projectId: string) {
    const project = (await findProjectById(projectId))!;
    const items = await itemRepo.findItemsByProject(projectId);
    return buildSummary(project, items.length);
}


export async function listItems(user: TokenPayload, projectId: string) {
    const project = await getProject(user, projectId);
    const items = await itemRepo.findItemsByProject(projectId);
    return { items, summary: buildSummary(project, items.length) };
}

export async function addItem(user: TokenPayload, projectId: string, data: CreateItemInput) {
    await getEditableProject(user, projectId);
    const item = await itemRepo.insertItem(projectId, data);
    return { item, summary: await freshSummary(projectId) };
}

export async function editItem(user: TokenPayload, projectId: string, itemId: string, data: UpdateItemInput) {
    await getEditableProject(user, projectId);
    const item = await itemRepo.updateItem(projectId, itemId, data);
    if (!item) throw new AppError("Item not found", 404);
    return { item, summary: await freshSummary(projectId) };
}

export async function removeItem(user: TokenPayload, projectId: string, itemId: string) {
    await getEditableProject(user, projectId);
    const deleted = await itemRepo.deleteItem(projectId, itemId);
    if (!deleted) throw new AppError("Item not found", 404);
    return { summary: await freshSummary(projectId) };
}