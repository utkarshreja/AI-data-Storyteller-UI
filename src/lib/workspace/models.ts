import { z } from 'zod';
export const kinds = ['files','chats','projects','insights','reports','analyses','exports','sources'] as const;
export type Kind = typeof kinds[number];
export const cellSchema = z.union([z.string(),z.number(),z.boolean(),z.null()]);
export const datasetSchema = z.object({ columns:z.array(z.string()), rows:z.array(z.record(cellSchema)) });
export type Dataset = z.infer<typeof datasetSchema>;
export const payloadSchema = z.object({
  text:z.string().optional(), dataset:datasetSchema.optional(), size:z.number().optional(), type:z.string().optional(), path:z.string().optional(),
  fileId:z.string().optional(), projectId:z.string().optional(), description:z.string().optional(), category:z.string().optional(), status:z.string().optional(),
  messages:z.array(z.object({id:z.string(),role:z.enum(['user','ai']),content:z.string()})).optional(),
  chatId:z.string().optional(), content:z.string().optional(), chart:z.object({type:z.string(),x:z.string(),y:z.string(),fileId:z.string()}).optional(),
  fileIds:z.array(z.string()).optional(), reportIds:z.array(z.string()).optional(), chatIds:z.array(z.string()).optional(), analysisIds:z.array(z.string()).optional(),
  format:z.string().optional(), sourceId:z.string().optional(),
});
export type Payload = z.infer<typeof payloadSchema>;
export const recordSchema = z.object({id:z.string(),user_id:z.string(),title:z.string(),payload:payloadSchema,created_at:z.string(),updated_at:z.string()});
export type WorkRecord = z.infer<typeof recordSchema>;
export type WorkspaceData = Record<Kind,WorkRecord[]>;
export const emptyWorkspace = ():WorkspaceData => ({files:[],chats:[],projects:[],insights:[],reports:[],analyses:[],exports:[],sources:[]});
export const tables = {files:'workspace_files',chats:'workspace_chats',projects:'workspace_projects',insights:'workspace_insights',reports:'workspace_reports',analyses:'workspace_analyses',exports:'workspace_exports',sources:'workspace_sources'} as const;
export function pageHead(title:string, description:string){const full=`${title} — AI Data Storyteller`;return {meta:[{title:full},{name:'description',content:description},{property:'og:title',content:full},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]};}
