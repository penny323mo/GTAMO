extends SceneTree
# Read-only export of the avenue meshes in the sister project Touge Run (trk15_district.res, same owner, same map frame).
# godot --headless --path <folder holding district.res> --script soup.gd
func _init():
	var library: MeshLibrary = ResourceLoader.load("res://district.res")
	var out := FileAccess.open("res://soup.bin",FileAccess.WRITE)
	for id in library.get_item_list():
		if library.get_item_name(id) != "": continue
		var mesh := library.get_item_mesh(id)
		var box := mesh.get_aabb()
		if box.end.x < -700 or box.position.x > 330 or box.end.z < -560 or box.position.z > 60: continue
		var a := mesh.surface_get_arrays(0)
		for i: int in a[Mesh.ARRAY_INDEX]:
			var v: Vector3 = a[Mesh.ARRAY_VERTEX][i]; var n: Vector3 = a[Mesh.ARRAY_NORMAL][i]
			var c: Color = a[Mesh.ARRAY_COLOR][i]; var u: Vector2 = a[Mesh.ARRAY_TEX_UV][i]
			out.store_buffer(PackedFloat32Array([v.x,v.y,v.z,n.x,n.y,n.z,c.r,c.g,c.b,c.a,u.x,u.y]).to_byte_array())
	quit()
