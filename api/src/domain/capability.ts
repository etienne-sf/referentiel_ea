export interface Capability {
  readonly sysId: string;
  readonly number: string;
  readonly name: string;
  readonly description?: string;
  readonly parentId?: string;
  readonly sysCreatedOn: Date;
  readonly sysCreatedBy?: string;
  readonly sysUpdatedOn: Date;
  readonly sysUpdatedBy?: string;
  readonly sysModCount: number;
}
