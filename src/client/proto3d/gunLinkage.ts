import { Group, type Object3D } from 'three';

type Bind = (resolve: (part: Object3D) => Object3D, frame: Object3D) => () => void;

/** Mount this group after the weapons. Its direct children are the driven
 * links. Read only the working gun's local transforms, so the hangar and
 * the flattened field rig can solve the same mechanism independently. */
export class GunLinkage extends Group {
  readonly bind: (resolve: (part: Object3D) => Object3D) => () => void;
  private readonly pose: () => void;

  constructor(bind: Bind) {
    super();
    this.bind = resolve => bind(resolve, resolve(this));
    this.pose = this.bind(node => node);
  }

  override updateMatrix() {
    this.pose();
    super.updateMatrix();
  }
}
