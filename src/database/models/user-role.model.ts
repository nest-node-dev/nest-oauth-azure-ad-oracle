import { Column, DataType, ForeignKey, Model, Table, AutoIncrement, PrimaryKey } from 'sequelize-typescript';
import { User } from './user.model';

/** App role names copied from the token "roles" claim. */
@Table({ tableName: 'app_user_roles', underscored: true })
export class UserRole extends Model {
  @PrimaryKey
  @AutoIncrement
  @Column(DataType.INTEGER)
  id!: number;

  @ForeignKey(() => User)
  @Column({ type: DataType.INTEGER, allowNull: false, unique: 'app_user_roles_user_role_uq' })
  userId!: number;

  @Column({ type: DataType.STRING(128), allowNull: false, unique: 'app_user_roles_user_role_uq' })
  role!: string;
}
