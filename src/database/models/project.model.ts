import { Column, DataType, Default, Model, PrimaryKey, Table } from 'sequelize-typescript';

export const PROJECT_STATUSES = ['active', 'archived'] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

/** Demo resource, scoped to the tenant (tid claim) of the creator. */
@Table({ tableName: 'app_projects', underscored: true })
export class Project extends Model {
  @PrimaryKey
  @Default(DataType.UUIDV4)
  @Column(DataType.STRING(36))
  id!: string;

  @Column({ type: DataType.STRING(64), allowNull: false })
  tenantId!: string;

  @Column({ type: DataType.STRING(200), allowNull: false })
  name!: string;

  @Column({ type: DataType.STRING(2000), allowNull: true })
  description!: string | null;

  @Default('active')
  @Column({ type: DataType.STRING(32), allowNull: false })
  status!: ProjectStatus;

  /** oid of the user who created the project. */
  @Column({ type: DataType.STRING(64), allowNull: false })
  createdBy!: string;
}
