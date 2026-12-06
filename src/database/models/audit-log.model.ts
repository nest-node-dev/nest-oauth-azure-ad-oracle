import { AutoIncrement, Column, DataType, Model, PrimaryKey, Table } from 'sequelize-typescript';

@Table({ tableName: 'app_audit_logs', underscored: true, updatedAt: false })
export class AuditLog extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER)
  id!: number;

  @Column({ type: DataType.STRING(64), allowNull: true })
  userOid!: string | null;

  @Column({ type: DataType.STRING(64), allowNull: true })
  tenantId!: string | null;

  @Column({ type: DataType.STRING(10), allowNull: false })
  httpMethod!: string;

  @Column({ type: DataType.STRING(512), allowNull: false })
  path!: string;

  @Column({ type: DataType.INTEGER, allowNull: false })
  statusCode!: number;

  @Column({ type: DataType.STRING(64), allowNull: true })
  ipAddress!: string | null;

  @Column({ type: DataType.INTEGER, allowNull: false })
  durationMs!: number;
}
