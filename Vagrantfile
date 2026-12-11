Vagrant.configure("2") do |config|
  config.vm.box = "ubuntu/jammy64"

  nodos = {
    "servidor"   => { ip: "192.168.56.10", mem: 1024, cpus: 1 },
    "multimedia" => { ip: "192.168.56.20", mem: 2048, cpus: 2 },
    "consola"    => { ip: "192.168.56.30", mem: 1024, cpus: 1 }
  }

  nodos.each do |nombre, opts|
    config.vm.define nombre do |nodo|
      nodo.vm.hostname = nombre
      nodo.vm.network "private_network", ip: opts[:ip]

      if nombre == "consola"
        nodo.vm.network "forwarded_port", guest: 8080, host: 8080
      end

      nodo.vm.provider "virtualbox" do |vb|
        vb.name = "secucom-#{nombre}"
        vb.memory = opts[:mem]
        vb.cpus = opts[:cpus]
      end

      nodo.vm.provision "shell", path: "provision/base.sh"
    end
  end
end