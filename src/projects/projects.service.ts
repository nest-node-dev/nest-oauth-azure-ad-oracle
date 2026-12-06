import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/sequelize';
import { TokenClaims } from '../auth/auth.types';
import { Project } from '../database/models/project.model';
import { CreateProjectDto } from './dto/create-project.dto';
import { ListProjectsQuery } from './dto/list-projects.query';
import { UpdateProjectDto } from './dto/update-project.dto';

/** Every query is filtered by the tenant id of the caller, so tenants never see each other's rows. */
@Injectable()
export class ProjectsService {
  constructor(@InjectModel(Project) private readonly projects: typeof Project) {}

  async list(tenantId: string, query: ListProjectsQuery) {
    const { rows, count } = await this.projects.findAndCountAll({
      where: { tenantId },
      order: [['createdAt', 'DESC']],
      limit: query.limit,
      offset: query.offset,
    });
    return { items: rows, total: count, limit: query.limit, offset: query.offset };
  }

  async get(tenantId: string, id: string): Promise<Project> {
    const project = await this.projects.findOne({ where: { id, tenantId } });
    if (!project) throw new NotFoundException(`Project ${id} not found`);
    return project;
  }

  create(claims: TokenClaims, dto: CreateProjectDto): Promise<Project> {
    return this.projects.create({
      name: dto.name,
      description: dto.description ?? null,
      status: dto.status ?? 'active',
      tenantId: claims.tid,
      createdBy: claims.oid,
    });
  }

  async update(tenantId: string, id: string, dto: UpdateProjectDto): Promise<Project> {
    const project = await this.get(tenantId, id);
    return project.update(dto);
  }

  async remove(tenantId: string, id: string): Promise<void> {
    const project = await this.get(tenantId, id);
    await project.destroy();
  }
}
