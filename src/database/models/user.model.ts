import { AutoIncrement, Column, DataType, Model, PrimaryKey, Table } from 'sequelize-typescript';

/** Local copy of an Entra ID identity. One row per (oid, tenant). */
@Table({ tableName: 'app_users', underscored: true })
export class User extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER)
  id!: number;

  @Column({ type: DataType.STRING(64), allowNull: false, unique: 'app_users_oid_tenant_uq' })
  oid!: string;

  @Column({ type: DataType.STRING(64), allowNull: false, unique: 'app_users_oid_tenant_uq' })
  tenantId!: string;

  @Column({ type: DataType.STRING(320), allowNull: true })
  upn!: string | null;

  @Column({ type: DataType.STRING(320), allowNull: true })
  email!: string | null;

  @Column({ type: DataType.STRING(256), allowNull: true })
  displayName!: string | null;

  @Column({ type: DataType.DATE, allowNull: true })
  lastLoginAt!: Date | null;
}
