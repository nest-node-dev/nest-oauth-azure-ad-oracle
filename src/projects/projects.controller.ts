import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { TokenClaims } from '../auth/auth.types';
import { CurrentClaims } from '../auth/current-user.decorator';
import { Roles } from '../auth/roles.decorator';
import { CreateProjectDto } from './dto/create-project.dto';
import { ListProjectsQuery } from './dto/list-projects.query';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ProjectsService } from './projects.service';

@ApiTags('projects')
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projects: ProjectsService) {}

  @Get()
  @Roles('Admin', 'Editor', 'Viewer')
  @ApiOperation({ summary: 'List projects of the caller tenant' })
  list(@CurrentClaims() claims: TokenClaims, @Query() query: ListProjectsQuery) {
    return this.projects.list(claims.tid, query);
  }

  @Get(':id')
  @Roles('Admin', 'Editor', 'Viewer')
  get(@CurrentClaims() claims: TokenClaims, @Param('id', ParseUUIDPipe) id: string) {
    return this.projects.get(claims.tid, id);
  }

  @Post()
  @Roles('Admin', 'Editor')
  create(@CurrentClaims() claims: TokenClaims, @Body() dto: CreateProjectDto) {
    return this.projects.create(claims, dto);
  }

  @Patch(':id')
  @Roles('Admin', 'Editor')
  update(
    @CurrentClaims() claims: TokenClaims,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projects.update(claims.tid, id, dto);
  }

  @Delete(':id')
  @Roles('Admin')
  @HttpCode(204)
  remove(@CurrentClaims() claims: TokenClaims, @Param('id', ParseUUIDPipe) id: string) {
    return this.projects.remove(claims.tid, id);
  }
}
